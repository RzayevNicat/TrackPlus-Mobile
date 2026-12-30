/** Google ünvan axtarışı və koordinatdan ünvan tapmaq (portaldakı Autocomplete və Geocoder-in qarşılığı) */
import Constants from 'expo-constants';

const key: string = Constants.expoConfig?.extra?.googlePlacesKey ?? '';
const TIMEOUT_MS = 10_000;

export const isPlacesAvailable = !!key;

export interface PlaceSuggestion {
  placeId: string;
  text: string;
}

export interface PickedAddress {
  latitude: number;
  longitude: number;
  address: string;
}

const getJson = async <T>(url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    // Cavabda və ünvanda açar ola bilər: xəta mətninə əlavə edilmir
    if (!response.ok) throw new Error(`Google xidməti: ${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
};

const PLACES_URL = 'https://places.googleapis.com/v1';

export const placesApi = {
  /** Places API (New). sessionToken yazmağı və seçimi bir hesablama sessiyasında birləşdirir */
  async search(input: string, sessionToken: string): Promise<PlaceSuggestion[]> {
    const data = await getJson<{
      suggestions?: { placePrediction?: { placeId: string; text?: { text?: string } } }[];
    }>(`${PLACES_URL}/places:autocomplete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key },
      body: JSON.stringify({ input, languageCode: 'az', regionCode: 'az', sessionToken }),
    });
    return (data.suggestions ?? []).flatMap(({ placePrediction: p }) =>
      p?.placeId && p.text?.text ? [{ placeId: p.placeId, text: p.text.text }] : [],
    );
  },

  async details({ placeId, text }: PlaceSuggestion, sessionToken: string): Promise<PickedAddress> {
    const data = await getJson<{ location?: { latitude: number; longitude: number }; formattedAddress?: string }>(
      `${PLACES_URL}/places/${encodeURIComponent(placeId)}?languageCode=az&sessionToken=${encodeURIComponent(sessionToken)}`,
      { headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'location,formattedAddress' } },
    );
    if (!data.location) throw new Error('Google xidməti: koordinat yoxdur');
    return { ...data.location, address: data.formattedAddress || text };
  },

  /** Geocoding API: tapılmasa boş mətn */
  async addressOf(latitude: number, longitude: number): Promise<string> {
    const data = await getJson<{ status: string; results?: { formatted_address: string }[] }>(
      `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&language=az&key=${encodeURIComponent(key)}`,
    );
    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') throw new Error(`Google xidməti: ${data.status}`);
    return data.results?.[0]?.formatted_address ?? '';
  },
};
