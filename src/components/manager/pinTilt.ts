/**
 * İşçi pinləri: üst-üstə düşənlər ucu yerində qalmaqla sağa və sola əyilir (portaldakı qaydalar).
 * Koordinatlar dəyişmir, hesablama ekran pikselinə görədir.
 */

/** Pinin ucundan başının mərkəzinə qədər və başın radiusu: ümumi hündürlük 42 */
const HEAD_DISTANCE = 27;
const HEAD_RADIUS = 15;
/** Kənar xətlərin hamarlanması üçün boşluq */
const PADDING = 1;

/** Bundan yaxın pinlər bir qrupdur */
const OVERLAP_PX = 34;
const PAIR_ANGLE = 45;
const FAN_ANGLE = 55;

interface GeoPoint {
  id: string;
  latitude: number;
  longitude: number;
}

/** Xəritənin görünən hissəsi */
export interface MapViewport {
  region: { latitudeDelta: number; longitudeDelta: number; latitude: number; longitude: number };
  /** Xəritənin fırlanma bucağı (dərəcə) */
  heading: number;
  width: number;
  height: number;
}

const toRad = (deg: number) => (deg * Math.PI) / 180;
/** Web Mercator: dünyanın eni 1 */
const mercatorX = (lng: number) => lng / 360;
const mercatorY = (lat: number) => -Math.log(Math.tan(Math.PI / 4 + toRad(lat) / 2)) / (2 * Math.PI);

/** Ekran nöqtələri (sabit sürüşmə ilə: yalnız aralarındakı məsafə və sıra lazımdır) */
const project = <P extends GeoPoint>(points: P[], { region, heading, width, height }: MapViewport) => {
  const cos = Math.cos(toRad(heading));
  const sin = Math.sin(toRad(heading));
  const spanX = mercatorX(region.longitudeDelta);
  const spanY =
    mercatorY(region.latitude - region.latitudeDelta / 2) - mercatorY(region.latitude + region.latitudeDelta / 2);
  // Fırlanmış xəritədə region ekranı əhatə edən düzbucaqlıdır
  const scale = Math.min(
    (width * Math.abs(cos) + height * Math.abs(sin)) / spanX,
    (width * Math.abs(sin) + height * Math.abs(cos)) / spanY,
  );
  return points.map(({ id, latitude, longitude }) => {
    const x = (mercatorX(longitude) - mercatorX(region.longitude)) * scale;
    const y = (mercatorY(latitude) - mercatorY(region.latitude)) * scale;
    return { id, x: x * cos + y * sin, y: y * cos - x * sin };
  });
};

/** Pin id-si → bucaq (dərəcə, mənfi: sola). Tək pinlər siyahıda yoxdur, onlar düz dayanır. */
export const tiltAngles = (points: GeoPoint[], viewport: MapViewport): Map<string, number> => {
  const angles = new Map<string, number>();
  if (points.length < 2 || !viewport.width || !viewport.height) return angles;
  const rest = new Set(project(points, viewport));
  for (const first of rest) {
    rest.delete(first);
    // Bir-birinə zəncir kimi toxunan pinlər də eyni qrupdadır
    const group = [first];
    for (const a of group) {
      for (const b of rest) {
        if (Math.hypot(a.x - b.x, a.y - b.y) >= OVERLAP_PX) continue;
        rest.delete(b);
        group.push(b);
      }
    }
    if (group.length < 2) continue;
    const max = group.length === 2 ? PAIR_ANGLE : FAN_ANGLE;
    // Eyni nöqtədəki pinlərin sırası yenilənmələr arasında dəyişməsin
    group.sort((a, b) => a.x - b.x || (a.id < b.id ? -1 : 1));
    group.forEach((p, i) => angles.set(p.id, -max + (2 * max * i) / (group.length - 1)));
  }
  return angles;
};

/**
 * Ucu başa toxunan xətlərlə birləşdirən üçbucaqlar (ucu aşağıda): kontur və içi.
 * Ölçülər tamdır: kəsr qalınlıqlı kənarlar yuvarlaqlaşdırılanda pinin ucu yerindən sürüşür.
 */
const OUTER_TAIL = { halfWidth: 12, height: 18 };
const INNER_TAIL = { halfWidth: 11, height: 17 };
/** İçin ucu konturun ucundan bu qədər yuxarıdadır */
const INNER_OFFSET = 1.8;

/** Əyilmiş pinin ölçüləri: çərçivə pinin özü qədərdir ki, şəffaf hissə qonşu pinin toxunuşunu tutmasın */
export const pinGeometry = (angle: number) => {
  const dx = Math.sin(toRad(angle));
  const dy = -Math.cos(toRad(angle));
  const headX = dx * HEAD_DISTANCE;
  const headY = dy * HEAD_DISTANCE;
  const left = Math.min(headX - HEAD_RADIUS, 0) - PADDING;
  const top = Math.min(headY - HEAD_RADIUS, 0) - PADDING;
  const width = Math.ceil(Math.max(headX + HEAD_RADIUS, 0) + PADDING - left);
  const height = Math.ceil(Math.max(headY + HEAD_RADIUS, 0) + PADDING - top);
  const tip = { x: -left, y: -top };
  /** Üçbucağın öz mərkəzi ətrafında fırlananda ucu düz yerinə düşən yeri; `from`: ucun pinin ucundan məsafəsi */
  const place = ({ halfWidth, height: h }: typeof OUTER_TAIL, from: number) => ({
    halfWidth,
    height: h,
    x: tip.x + dx * (from + h / 2) - halfWidth,
    y: tip.y + dy * (from + h / 2) - h / 2,
  });
  return {
    width,
    height,
    tip,
    head: { x: tip.x + headX - HEAD_RADIUS, y: tip.y + headY - HEAD_RADIUS, size: 2 * HEAD_RADIUS },
    outer: place(OUTER_TAIL, 0),
    inner: place(INNER_TAIL, INNER_OFFSET),
  };
};
