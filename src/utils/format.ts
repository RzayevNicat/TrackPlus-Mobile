const pad = (n: number) => String(n).padStart(2, '0');
const BAKU_OFFSET_MS = 4 * 3600 * 1000;

interface Parts {
  y: string;
  mo: string;
  d: string;
  /** Tarixdə saat hissəsi yoxdursa undefined */
  h?: string;
  mi?: string;
}

/**
 * Backend tarixini hissələrə ayırır. Saat qurşağı işarəsi olmayan tarix olduğu kimi,
 * qurşaqlı tarix (Z, +02:00 ...) Bakı vaxtına (UTC+4) çevrilərək götürülür.
 */
const parseParts = (iso?: string | null): Parts | null => {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(iso);
  if (!m) return null;
  const parts: Parts = { y: m[1], mo: m[2], d: m[3], h: m[4], mi: m[5] };
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(iso) && parts.h !== undefined) {
    const baku = new Date(Date.parse(iso) + BAKU_OFFSET_MS);
    return {
      y: String(baku.getUTCFullYear()),
      mo: pad(baku.getUTCMonth() + 1),
      d: pad(baku.getUTCDate()),
      h: pad(baku.getUTCHours()),
      mi: pad(baku.getUTCMinutes()),
    };
  }
  return parts;
};

/** "DD.MM.YYYY HH:mm"; saat 00:00-dırsa yalnız tarix */
export const formatDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  const p = parseParts(iso);
  if (!p) return iso;
  const date = `${p.d}.${p.mo}.${p.y}`;
  return p.h === undefined || (p.h === '00' && p.mi === '00') ? date : `${date} ${p.h}:${p.mi}`;
};

/** "DD.MM.YYYY, HH:mm": saat 00:00 olsa da göstərilir (lokasiya qeydləri) */
export const formatFullDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  const p = parseParts(iso);
  return p ? `${p.d}.${p.mo}.${p.y}, ${p.h ?? '00'}:${p.mi ?? '00'}` : iso;
};

export const formatPeriod = (from?: string | null, to?: string | null): string => {
  if (!from && !to) return '—';
  return `${formatDateTime(from)} – ${formatDateTime(to)}`;
};

/** Tarixin "YYYY-MM-DD" açarı (təqvimdə günü tanımaq üçün); tarix yoxdursa null */
export const toDateKey = (iso?: string | null): string | null => {
  const p = parseParts(iso);
  return p ? `${p.y}-${p.mo}-${p.d}` : null;
};

/** Bakı vaxtı ilə "YYYY-MM-DDTHH:mm"; tarix yoxdursa null */
export const toMinuteKey = (iso?: string | null): string | null => {
  const p = parseParts(iso);
  return p ? `${p.y}-${p.mo}-${p.d}T${p.h ?? '00'}:${p.mi ?? '00'}` : null;
};

/** Saniyəyə qədər açar: eyni qeydi müxtəlif cavablarda tanımaq üçün (saat qurşağı saniyəni dəyişmir) */
export const toSecondKey = (iso?: string | null): string | null => {
  const minute = toMinuteKey(iso);
  return minute && `${minute}:${/T\d{2}:\d{2}:(\d{2})/.exec(iso!)?.[1] ?? '00'}`;
};

export const dateKeyFromParts = (year: number, monthIndex: number, day: number): string =>
  `${year}-${pad(monthIndex + 1)}-${pad(day)}`;

/** Bu günün açarı (cihazın yerli vaxtı ilə) */
export const todayKey = (): string => {
  const n = new Date();
  return dateKeyFromParts(n.getFullYear(), n.getMonth(), n.getDate());
};

/** "YYYY-MM-DD" → "DD.MM.YYYY" */
export const formatDateKey = (key: string): string => {
  const [y, m, d] = key.split('-');
  return `${d}.${m}.${y}`;
};

/** Dəqiqə dəyərini "15 dəq" / "1 saat 30 dəq" kimi göstərir */
export const formatMinutes = (minutes?: number | null): string => {
  if (minutes === undefined || minutes === null) return '—';
  if (minutes < 60) return `${minutes} dəq`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} saat ${m} dəq` : `${h} saat`;
};
