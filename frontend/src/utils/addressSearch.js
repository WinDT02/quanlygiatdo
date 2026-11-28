// Gợi ý địa chỉ cho ô <AddressAutocomplete>. Ô nhập gọi searchAddresses(chữ đang gõ), hàm này chọn MỘT nguồn dữ liệu:
//
//  1. Có VITE_GOOGLE_MAPS_API_KEY -> Google Places API (New) "autocomplete": cùng dữ liệu Google Maps, đầy đủ nhất,
//                                    nhưng cần tài khoản Google Cloud có bật thanh toán.
//  2. Có VITE_GOONG_API_KEY       -> Goong (bản đồ của Việt Nam): dữ liệu số nhà, hẻm, phường xã Việt Nam tốt,
//                                    đăng ký key ở account.goong.io (dùng "API key", không phải "Maptiles key").
//  3. Không có key nào            -> Photon (dữ liệu OpenStreetMap, miễn phí, không cần key). Chạy được ngay nhưng
//                                    dữ liệu Việt Nam ít: thường chỉ có tên đường / địa điểm lớn, nhiều số nhà không có.
//
// Mọi nguồn đều trả về mảng { id, text, main?, secondary? }; `text` là địa chỉ đầy đủ được ghi vào ô nhập.
// Không tìm thấy thì khách vẫn tự gõ tay được: ô nhập không bắt buộc phải chọn gợi ý.

const GOOGLE_KEY = import.meta.env?.VITE_GOOGLE_MAPS_API_KEY ?? '';
const GOONG_KEY = import.meta.env?.VITE_GOONG_API_KEY ?? '';

/** Nguồn đang dùng: 'google' | 'goong' | 'osm' (để hiện dòng ghi nguồn dữ liệu dưới danh sách gợi ý). */
export const addressProvider = () => (GOOGLE_KEY ? 'google' : GOONG_KEY ? 'goong' : 'osm');

// Ưu tiên kết quả quanh TP. Hồ Chí Minh (khu vực phục vụ của tiệm); gợi ý ở nơi khác trong Việt Nam vẫn hiện.
const BIAS = { lat: 10.7769, lng: 106.7009, radiusMeters: 50000 };


/** Một token ngẫu nhiên cho mỗi "phiên gõ"; Google tính tiền cả phiên là một request khi dùng lại cùng token. */
export function newSessionToken() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function searchGoogle(query, { signal, sessionToken }) {
  const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_KEY,
      'X-Goog-FieldMask':
        'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,' +
        'suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text',
    },
    body: JSON.stringify({
      input: query,
      languageCode: 'vi',
      regionCode: 'VN',
      includedRegionCodes: ['vn'],
      sessionToken,
      locationBias: {
        circle: { center: { latitude: BIAS.lat, longitude: BIAS.lng }, radius: BIAS.radiusMeters },
      },
    }),
  });
  if (!res.ok) throw new Error(`Google Places ${res.status}`);
  const data = await res.json();
  return (data.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter(Boolean)
    .map((p) => ({
      id: p.placeId,
      text: p.text?.text ?? '',
      main: p.structuredFormat?.mainText?.text,
      secondary: p.structuredFormat?.secondaryText?.text,
    }))
    .filter((s) => s.text);
}

async function searchGoong(query, { signal }) {
  const url = new URL('https://rsapi.goong.io/Place/AutoComplete');
  url.searchParams.set('api_key', GOONG_KEY);
  url.searchParams.set('input', query);
  url.searchParams.set('location', `${BIAS.lat},${BIAS.lng}`);
  url.searchParams.set('radius', String(Math.round(BIAS.radiusMeters / 1000))); // Goong tính bằng km
  url.searchParams.set('limit', '6');
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Goong ${res.status}`);
  const data = await res.json();
  return (data.predictions ?? [])
    .map((p) => ({
      id: p.place_id,
      text: p.description ?? '',
      main: p.structured_formatting?.main_text,
      secondary: p.structured_formatting?.secondary_text,
    }))
    .filter((s) => s.text);
}

/** "184 Cao Lỗ, Phường 4, Quận 8, Hồ Chí Minh" from a Photon feature (only the parts that exist, no duplicates). */
export function formatPhotonFeature(props = {}) {
  const street = props.street
    ? [props.housenumber, props.street].filter(Boolean).join(' ')
    : props.name; // một địa điểm có tên (tòa nhà, cửa hàng...) thì không có dòng tên đường
  const parts = [
    street,
    props.name && props.street && props.name !== props.street ? props.name : null, // "Chung cư X" after the street
    props.district || props.suburb || props.locality,
    props.city || props.county,
    props.state,
  ].filter(Boolean);
  const seen = new Set();
  return parts.filter((p) => (seen.has(p) ? false : seen.add(p))).join(', ');
}

async function searchPhoton(query, { signal }) {
  const url = new URL('https://photon.komoot.io/api/');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '10');
  url.searchParams.set('lat', String(BIAS.lat));
  url.searchParams.set('lon', String(BIAS.lng));
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Photon ${res.status}`);
  const data = await res.json();
  const seen = new Set();
  return (data.features ?? [])
    .filter((f) => f.properties?.countrycode === 'VN')
    .map((f) => {
      const p = f.properties;
      const text = formatPhotonFeature(p);
      return { id: `${p.osm_type}${p.osm_id}`, text, main: undefined, secondary: undefined };
    })
    .filter((s) => s.text && (seen.has(s.text) ? false : seen.add(s.text)))
    .slice(0, 6);
}

/** @returns {Promise<Array<{id:string,text:string,main?:string,secondary?:string}>>} */
export function searchAddresses(query, options = {}) {
  const provider = addressProvider();
  if (provider === 'google') return searchGoogle(query, options);
  if (provider === 'goong') return searchGoong(query, options);
  return searchPhoton(query, options);
}
