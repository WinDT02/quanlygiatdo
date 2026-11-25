// Address suggestions for the <AddressAutocomplete> box.
//
//  * With VITE_GOOGLE_MAPS_API_KEY set  -> Google Places API (New) "autocomplete" (same data as Google Maps).
//  * Without a key                      -> Photon (OpenStreetMap data, free, no key) so the box works out of the box.
//
// Both return a plain array of { id, text, secondary? } where `text` is the full address that is written into the input.

const GOOGLE_KEY = import.meta.env?.VITE_GOOGLE_MAPS_API_KEY ?? '';

// Bias the results towards Ho Chi Minh City (the shop's service area); suggestions elsewhere in Vietnam still appear.
const BIAS = { lat: 10.7769, lng: 106.7009, radiusMeters: 50000 };

export const hasGooglePlaces = () => Boolean(GOOGLE_KEY);

/** One random token per "typing session"; Google bills a whole session as one request when the same token is reused. */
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
    : props.name; // a named place (building, shop...) has no street line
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
