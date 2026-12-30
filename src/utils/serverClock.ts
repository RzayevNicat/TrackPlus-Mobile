/**
 * Server vaxtı: hər API cavabının `Date` başlığından hesablanır.
 * Moderator tərəfində my-config çağırılmır, ona görə "bu gün" və standart aralıqlar buradan götürülür:
 * telefonun saatı səhv olsa belə tarixlər düzgün qalır. Hələ cavab gəlməyibsə telefonun vaxtı istifadə olunur.
 */
let offsetMs = 0;

export const noteServerDate = (header: unknown): void => {
  if (typeof header !== 'string') return;
  const ms = Date.parse(header);
  if (Number.isFinite(ms)) offsetMs = ms - Date.now();
};

export const serverNow = (): number => Date.now() + offsetMs;
