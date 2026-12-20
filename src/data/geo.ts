export interface LatLng {
  lat: number;
  lng: number;
}

/** Lomé city centre: the reference point until the user shares their location. */
export const LOME: LatLng = { lat: 6.1375, lng: 1.2123 };

const EARTH_RADIUS_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in km (straight line, not road distance). */
export function haversineKm(a: LatLng, b: LatLng) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** 0.42 -> "420 m", 4.23 -> "4.2 km", 123.4 -> "123 km". */
export function formatDistance(km: number) {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** Opens turn-by-turn directions in Google Maps (app if installed, else web). */
export const directionsUrl = ({ lat, lng }: LatLng) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

/** Opens navigation in Waze (app if installed, else web). */
export const wazeUrl = ({ lat, lng }: LatLng) => `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;

/** A shareable map link for a point. */
export const mapLinkUrl = ({ lat, lng }: LatLng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
