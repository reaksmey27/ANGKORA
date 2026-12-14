const PHNOM_PENH_CENTER = { lat: 11.5564, lng: 104.9282 };
const CAMBODIA_BOUNDS = {
  north: 14.75,
  south: 9.85,
  west: 102.25,
  east: 107.7
};
const CAMBODIA_POLYGON = [
  [11.64, 102.87],
  [11.15, 102.98],
  [10.48, 103.22],
  [10.38, 104.25],
  [10.43, 104.48],
  [10.68, 104.96],
  [10.95, 105.08],
  [10.9, 105.82],
  [11.08, 106.21],
  [11.65, 105.9],
  [11.98, 106.45],
  [12.35, 107.5],
  [13.65, 107.65],
  [14.7, 107.58],
  [14.35, 106.45],
  [13.94, 105.94],
  [14.38, 105.22],
  [14.36, 104.68],
  [14.43, 103.68],
  [13.66, 102.5],
  [13.02, 102.38],
  [12.83, 102.48],
  [12.18, 102.7]
];
function isWithinCambodiaBounds(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return lat >= CAMBODIA_BOUNDS.south && lat <= CAMBODIA_BOUNDS.north && lng >= CAMBODIA_BOUNDS.west && lng <= CAMBODIA_BOUNDS.east;
}
function isCoordinateInCambodia(lat, lng) {
  if (!isWithinCambodiaBounds(lat, lng)) return false;
  let inside = false;
  for (let i = 0, j = CAMBODIA_POLYGON.length - 1; i < CAMBODIA_POLYGON.length; j = i++) {
    const [yi, xi] = CAMBODIA_POLYGON[i];
    const [yj, xj] = CAMBODIA_POLYGON[j];
    const intersects = yi > lat !== yj > lat && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}
export {
  CAMBODIA_BOUNDS,
  PHNOM_PENH_CENTER,
  isCoordinateInCambodia,
  isWithinCambodiaBounds
};
