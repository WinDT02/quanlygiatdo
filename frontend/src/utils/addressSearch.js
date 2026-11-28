// Gợi ý địa chỉ cho ô <AddressAutocomplete>.
//
//  * Có đặt VITE_GOOGLE_MAPS_API_KEY  -> Google Places API (New) "autocomplete" (cùng dữ liệu với Google Maps).
//  * Không có key                     -> Photon (dữ liệu OpenStreetMap, miễn phí, không cần key) nên ô vẫn chạy ngay khi chưa cấu hình.
//
// Cả hai trả về mảng thường gồm { id, text, secondary? }, trong đó `text` là địa chỉ đầy đủ được ghi vào ô nhập.

const GOOGLE_KEY = import.meta.env?.VITE_GOOGLE_MAPS_API_KEY ?? '';

// Ưu tiên kết quả quanh TP. Hồ Chí Minh (khu vực phục vụ của tiệm); gợi ý ở nơi khác trong Việt Nam vẫn hiện.
const BIAS = { lat: 10.7769, lng: 106.7009, radiusMeters: 50000 };

export const hasGooglePlaces = () => Boolean(GOOGLE_KEY);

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
  url.searchParams.set('limit', '8');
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
  return GOOGLE_KEY ? searchGoogle(query, options) : searchPhoton(query, options);
}
