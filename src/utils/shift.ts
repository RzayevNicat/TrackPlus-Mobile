import { TIME_REGEX, bakuDateKey, bakuTime } from './bakuTime';
import { formatDateKey, toDateKey, toMinuteKey } from './format';
import { serverNow } from './serverClock';

/** İş saatları, məs. { start: "09:00", end: "18:00" }. crossesMidnight: növbəti gün bitir (22:00-06:00) */
export interface ShiftDTO {
  start: string;
  end: string;
  crossesMidnight?: boolean;
}

/** effectiveFrom-dan qüvvəyə minən dəyişiklik; shift null: həmin tarixdən iş saatı məhdudiyyəti götürülür */
export interface PendingShiftDTO {
  effectiveFrom: string;
  shift: ShiftDTO | null;
}

/** "09:00:00" → "09:00" */
export const hourMinute = (value: unknown): string | null =>
  typeof value === 'string' ? (/^\d{2}:\d{2}/.exec(value)?.[0] ?? null) : null;

/** "09:00-18:00"; iş saatı yoxdursa null */
export const formatShift = (shift?: ShiftDTO | null): string | null => {
  const start = hourMinute(shift?.start);
  const end = hourMinute(shift?.end);
  return start && end ? `${start}-${end}` : null;
};

/** "10:00-19:00 (27.12.2026 tarixindən)"; iş saatları götürülürsə "Bütün gün (27.12.2026 tarixindən)" */
export const formatPendingShift = (pending?: PendingShiftDTO | null): string | null => {
  const date = toDateKey(pending?.effectiveFrom);
  if (!pending || !date) return null;
  const hours = pending.shift ? formatShift(pending.shift) : 'Bütün gün';
  return hours && `${hours} (${formatDateKey(date)} tarixindən)`;
};

/** Növbəti iş saatının başlaması: "09:00", 24 saatdan uzaqdırsa tarixlə */
export const formatNextStart = (ms: number): string =>
  ms - serverNow() < 24 * 3600 * 1000 ? bakuTime(ms) : `${formatDateKey(bakuDateKey(ms))} ${bakuTime(ms)}`;

/* --------------------------- Moderator / direktor tərəfi --------------------------- */

const MIN_SHIFT_MINUTES = 30;
const DAY_MINUTES = 24 * 60;
const toMinutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Bitmə başlamadan tezdir: növbəti gün bitir */
export const isOvernight = (shift: ShiftDTO): boolean =>
  shift.crossesMidnight ?? toMinutes(shift.end) < toMinutes(shift.start);

/** Backend-in 929 qaydaları; xəta mətni və ya null */
export const validateShift = (start: string, end: string): string | null => {
  if (!TIME_REGEX.test(start) || !TIME_REGEX.test(end)) return 'Başlama və bitmə saatını (HH:mm) daxil edin';
  if (start === end) return 'İş saatının başlama və bitmə vaxtı eyni ola bilməz.';
  const minutes = (toMinutes(end) - toMinutes(start) + DAY_MINUTES) % DAY_MINUTES;
  return minutes < MIN_SHIFT_MINUTES ? 'İş saatı ən azı 30 dəqiqə olmalıdır.' : null;
};

/** "09:00 – 18:00" və ya "22:00 – 06:00 (gecə növbəsi)"; iş saatı yoxdursa null */
export const shiftLabel = (shift?: ShiftDTO | null): string | null => {
  const start = hourMinute(shift?.start);
  const end = hourMinute(shift?.end);
  if (!shift || !start || !end) return null;
  return `${start} – ${end}${isOvernight(shift) ? ' (gecə növbəsi)' : ''}`;
};

export const NO_SHIFT = 'Təyin olunmayıb';

/** "26.12.2026 tarixindən: 10:00 – 19:00"; gözləyən dəyişiklik yoxdursa null */
export const pendingShiftLabel = (pending?: PendingShiftDTO | null): string | null => {
  const date = toDateKey(pending?.effectiveFrom);
  if (!pending || !date) return null;
  const hours = pending.shift ? shiftLabel(pending.shift) : 'iş saatı silinəcək';
  return hours && `${formatDateKey(date)} tarixindən: ${hours}`;
};

interface GroupShift {
  shift?: ShiftDTO | null;
  /** Üzvlərin iş saatları fərqlidir (shift null olur) */
  shiftMixed?: boolean;
  pendingShift?: PendingShiftDTO | null;
  hasPendingShift?: boolean;
}

export const groupShiftLabel = (group: GroupShift, empty: string = NO_SHIFT): string =>
  shiftLabel(group.shift) ?? (group.shiftMixed ? 'Üzvlərə görə fərqli' : empty);

export const groupPendingShiftLabel = (group: GroupShift): string | null =>
  pendingShiftLabel(group.pendingShift) ??
  (group.hasPendingShift ? 'Üzvlərə görə fərqli dəyişiklik gözləyir' : null);

/** Canlı lokasiya: işçi iş saatından kənardadır. Növbəti iş saatı bu gün deyilsə tarix də yazılır. */
export const offShiftLabel = (nextShiftStartsAt?: string | null): string => {
  const [date, time] = toMinuteKey(nextShiftStartsAt)?.split('T') ?? [];
  if (!date) return 'İş saatından kənarda';
  return `İş saatından kənarda, növbəti: ${date === bakuDateKey() ? '' : `${formatDateKey(date)} `}${time}`;
};
