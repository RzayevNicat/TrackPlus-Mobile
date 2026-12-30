import type { EnumItemDTO } from '@/api/questions';

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

/** Enum-un məntiqi açarı (kiçik hərflə): "current", "past" ... */
export const enumKey = (item?: EnumItemDTO | null): string => {
  if (!item) return '';
  const candidate = [item.key, item.code, item.name, item.value, item.label].map(str).find(Boolean);
  return (candidate ?? '').toLowerCase();
};

/** Enum-un serverdən gələn mətni */
export const enumText = (item?: EnumItemDTO | null): string => {
  if (!item) return '';
  return [item.name, item.label, item.text, item.title, item.description, item.key, item.value].map(str).find(Boolean) ?? '';
};

const LABELS: Record<string, string> = {
  current: 'Cari',
  upcoming: 'Gələcək',
  past: 'Keçmiş',
  deactivated: 'Deaktiv',
  activated: 'Aktiv',
  finished: 'Bitmiş',
};

/** Tanınan açarlar üçün Azərbaycanca ad, qalanlar üçün serverin mətni */
export const enumLabel = (item?: EnumItemDTO | null): string => LABELS[enumKey(item)] ?? enumText(item);
