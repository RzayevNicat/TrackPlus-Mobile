import { bakuDateKey, bakuTime } from './bakuTime';
import { toMinuteKey } from './format';

/** Qrupun statusu: Deactivated (yeni, hələ aktivləşdirilməyib), Activated, Finished (bitib, yenidən aktivləşmir) */
export type GroupStatus = 'Deactivated' | 'Activated' | 'Finished';

const BY_VALUE: GroupStatus[] = ['Deactivated', 'Activated', 'Finished'];

/**
 * Backend enum-u mətn ("Finished"), rəqəm və ya { value, label } obyekti kimi qaytara bilər; hamısı bir şəklə salınır.
 * Tanınmayan dəyər undefined olur.
 */
export const toGroupStatus = (raw: unknown): GroupStatus | undefined => {
  if (typeof raw === 'number') return BY_VALUE[raw];
  if (typeof raw === 'string') {
    const text = raw.trim().toLowerCase();
    if (/^\d+$/.test(text)) return BY_VALUE[Number(text)];
    // "deactivated" sözündə "activated" da var: əvvəlcə o yoxlanır
    if (/^(deactiv|deaktiv)/.test(text)) return 'Deactivated';
    if (/^(finish|bit)/.test(text)) return 'Finished';
    if (/^(activ|aktiv)/.test(text)) return 'Activated';
    return undefined;
  }
  if (typeof raw === 'object' && raw !== null) {
    const o = raw as Record<string, unknown>;
    for (const v of [o.key, o.code, o.name, o.label, o.value, o.id]) {
      const status = toGroupStatus(v);
      if (status) return status;
    }
  }
  return undefined;
};

const bakuNowKey = () => `${bakuDateKey()}T${bakuTime()}`;

/** Başlama vaxtı çatıb: başlama tarixi artıq dəyişmir */
export const isGroupStarted = (activeFrom: string | null): boolean => {
  const from = toMinuteKey(activeFrom);
  return !!from && from <= bakuNowKey();
};

/** Bitmə vaxtı keçib */
export const isPeriodEnded = (activeTo?: string | null): boolean => {
  const to = toMinuteKey(activeTo);
  return !!to && to <= bakuNowKey();
};

/** Qrup bitib: statusu Finished-dir və ya aktiv qrupun bitmə vaxtı keçib (server statusu hələ yeniləməyib) */
export const isGroupFinished = (g: { status?: GroupStatus; activeTo: string | null }): boolean =>
  g.status === 'Finished' || (g.status === 'Activated' && isPeriodEnded(g.activeTo));

/** Müddəti dəyişmək: yalnız aktiv və bitmə vaxtı keçməmiş qrup (yeni → 918, bitmiş → 922) */
export const canChangeGroupPeriod = (g: { status?: GroupStatus; activeTo: string | null }): boolean => {
  const to = toMinuteKey(g.activeTo);
  return g.status === 'Activated' && (!to || to > bakuNowKey());
};
