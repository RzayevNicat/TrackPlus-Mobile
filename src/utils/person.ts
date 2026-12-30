/** "Ad Soyad" */
export const fullName = (p: { firstName?: string | null; lastName?: string | null }): string =>
  [p.firstName, p.lastName].filter(Boolean).join(' ') || '—';

const REQUIRED = 'Bu sahəni doldurun';

export const required = (v: string): string | null => (v.trim() ? null : REQUIRED);

const pattern = (regex: RegExp, message: string) => (v: string) =>
  required(v) ?? (regex.test(v.trim()) ? null : message);

/** Portaldakı formalarla eyni qaydalar; xəta mətni və ya null qaytarır */
export const validateIdCard = pattern(/^(AA\d{7}|AZE\d{8})$/, 'Format: AA1234567 və ya AZE12345678');
export const validateFin = pattern(/^[A-Z0-9]{7}$/, 'FİN kod 7 simvoldan ibarət olmalıdır');
export const validatePhone = pattern(/^0\d{9}$/, 'Format: 0501234567');
export const validateVoen = pattern(/^\d{10}$/, 'VÖEN 10 rəqəmdən ibarət olmalıdır');

/** İzləmə intervalı: 1–1440 dəqiqə. Boş dəyər yalnız `optional` olanda qəbul edilir. */
export const validateInterval = (v: string, optional = false): string | null => {
  if (!v.trim()) return optional ? null : 'İntervalı daxil edin';
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 1440 ? null : 'İnterval 1–1440 dəqiqə olmalıdır';
};

export const parseInterval = (v: string): number | null => (v.trim() ? Number(v) : null);
