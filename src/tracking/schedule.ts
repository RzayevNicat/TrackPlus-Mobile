/**
 * İzləmə cədvəli. Bütün qərarlar SERVER vaxtına görə verilir:
 * cavabın gəldiyi anda `offsetMs = ServerTime - telefonVaxtı` hesablanır, sonra serverNow = Date.now() + offsetMs.
 * Beləliklə telefonun saatı/tarixi səhv olsa belə ActiveFrom / ActiveTo düzgün müqayisə olunur.
 * (Telefon saatı izləmə başladıqdan sonra əl ilə dəyişdirilsə, növbəti konfiqurasiya yenilənməsinə qədər sapma qala bilər.)
 */

export interface TrackingState {
  groupId: string | null;
  intervalMs: number;
  /** Server vaxtı (ms, UTC epoch) */
  fromMs: number | null;
  toMs: number | null;
  /** İş saatı xaricindəyik (isTracking false, hasShift true): heç nə göndərilmir */
  offShift?: boolean;
  /** Hazırkı iş saatının bitməsi / növbəti iş saatının başlaması (server vaxtı) */
  shiftEndMs?: number | null;
  nextShiftMs?: number | null;
  /** Konfiqurasiyanın alındığı günün sonu (server vaxtı): iş saatı dəyişiklikləri gecə yarısı qüvvəyə minir */
  recheckMs?: number | null;
  /** server vaxtı - telefon vaxtı */
  offsetMs: number;
  /** Ən son uğurla göndərilmiş nöqtənin server vaxtı (0 = hələ yoxdur) */
  lastSentMs: number;
}

const ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;
/** Zonası olmayan backend tarixləri Bakı vaxtı (UTC+4) kimi qəbul edilir (tətbiqin qalan hissəsi ilə eyni qayda) */
const BAKU = '+04:00';
const BAKU_OFFSET_MS = 4 * 3600_000;
const DAY_MS = 24 * 3600_000;

const nextMidnightMs = (serverMs: number): number =>
  (Math.floor((serverMs + BAKU_OFFSET_MS) / DAY_MS) + 1) * DAY_MS - BAKU_OFFSET_MS;

/** Backend tarixini epoch ms-ə çevirir (zonalı da, zonasız da, .NET-in 7 rəqəmli kəsri də) */
export const parseServerMs = (value?: string | null): number | null => {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/(\.\d{3})\d+/, '$1');
  const iso = ZONE.test(trimmed) ? trimmed : `${trimmed}${BAKU}`;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
};

export const serverNowMs = (s: Pick<TrackingState, 'offsetMs'>, deviceNow = Date.now()): number =>
  deviceNow + s.offsetMs;

/** Konfiqurasiya dünənkidir: göndərməzdən əvvəl yenilənməlidir */
export const needsRefresh = (state: TrackingState | null, deviceNow = Date.now()): boolean =>
  state?.recheckMs != null && serverNowMs(state, deviceNow) >= state.recheckMs;

export type TrackingPhase = 'off' | 'waiting' | 'active' | 'ended' | 'offShift';

/**
 * İzləmənin indiki mərhələsi.
 * off: izləmə yoxdur; waiting: ActiveFrom hələ gəlməyib; active: lokasiya götürülür; ended: ActiveTo keçib;
 * offShift: iş saatı xaricindəyik.
 * nextCheckMs: konfiqurasiyanı nə vaxt yenidən yoxlamaq lazımdır (başlama/bitmə anı).
 * Mənfi və ya 0: həmin an artıq keçib, konfiqurasiya köhnəlib.
 */
export const evaluate = (
  state: TrackingState | null,
  deviceNow = Date.now(),
): { phase: TrackingPhase; nextCheckMs: number | null } => {
  if (!state) return { phase: 'off', nextCheckMs: null };
  const now = serverNowMs(state, deviceNow);
  // Keçmiş gecə yarısı nəzərə alınmır (şəbəkə yox idi): bunu needsRefresh yoxlayır
  const recheckMs = needsRefresh(state, deviceNow) ? null : (state.recheckMs ?? null);
  const untilFirst = (...times: (number | null)[]): number | null => {
    const known = times.filter((ms): ms is number => ms !== null);
    return known.length > 0 ? Math.min(...known) - now : null;
  };
  if (state.offShift) return { phase: 'offShift', nextCheckMs: untilFirst(state.nextShiftMs ?? null, recheckMs) };
  if (!state.groupId || state.intervalMs <= 0) return { phase: 'off', nextCheckMs: null };
  if (state.toMs !== null && now >= state.toMs) return { phase: 'ended', nextCheckMs: null };
  if (state.fromMs !== null && now < state.fromMs) return { phase: 'waiting', nextCheckMs: state.fromMs - now };
  const shiftEndMs = state.shiftEndMs ?? null;
  // İş saatı bitib: növbəti başlama anı yalnız təzə konfiqurasiyadan bilinir
  if (shiftEndMs !== null && now >= shiftEndMs) return { phase: 'offShift', nextCheckMs: 0 };
  return { phase: 'active', nextCheckMs: untilFirst(state.toMs, shiftEndMs, recheckMs) };
};

/** Növbəti nöqtə göndərilməlidirmi (interval keçibsə; bir neçə saniyə tolerantlıq ilə) */
export const isDue = (state: TrackingState, deviceNow = Date.now()): boolean =>
  state.lastSentMs === 0 || serverNowMs(state, deviceNow) - state.lastSentMs >= state.intervalMs - 5_000;

/** İki interval və daha çox boşluq olubsa "Lokasiya gəlmədi" (Missed) göndərilməlidir */
export const hasMissedGap = (state: TrackingState, deviceNow = Date.now()): boolean =>
  state.lastSentMs !== 0 && serverNowMs(state, deviceNow) - state.lastSentMs >= state.intervalMs * 2;

/** Konfiqurasiyadan vəziyyət qurur */
export const buildState = (
  cfg: {
    isTracking: boolean;
    intervalMinutes?: number | null;
    trackingGroupId?: string | null;
    activeFrom?: string | null;
    activeTo?: string | null;
    hasShift?: boolean;
    currentShiftEndsAt?: string | null;
    nextShiftStartsAt?: string | null;
    pendingShift?: object | null;
    serverTime: string;
  },
  receivedAtDeviceMs: number,
  previous: TrackingState | null,
): TrackingState | null => {
  const serverMs = parseServerMs(cfg.serverTime);
  if (serverMs === null) return null;
  const intervalMs = Math.round((cfg.intervalMinutes ?? 0) * 60_000);
  const groupId = cfg.isTracking && intervalMs > 0 ? (cfg.trackingGroupId ?? 'unknown') : null;
  // Əvvəlki iş saatı bitibsə aradakı fasilə "Lokasiya gəlmədi" sayılmamalıdır
  const previousShiftEnded = previous?.shiftEndMs != null && previous.shiftEndMs <= serverMs;
  const keepLastSent = previous && previous.groupId === groupId && !previousShiftEnded;
  const nextShiftMs = parseServerMs(cfg.nextShiftStartsAt);
  // Qabaqda nə iş saatı, nə də dəyişiklik varsa (qrup bitir) gecə oyanmağa ehtiyac yoxdur
  const nightly = groupId !== null || (cfg.hasShift === true && (nextShiftMs !== null || !!cfg.pendingShift));
  return {
    groupId,
    intervalMs,
    fromMs: parseServerMs(cfg.activeFrom),
    toMs: parseServerMs(cfg.activeTo),
    offShift: !cfg.isTracking && cfg.hasShift === true,
    shiftEndMs: parseServerMs(cfg.currentShiftEndsAt),
    nextShiftMs,
    recheckMs: nightly ? nextMidnightMs(serverMs) : null,
    offsetMs: serverMs - receivedAtDeviceMs,
    lastSentMs: keepLastSent ? previous.lastSentMs : 0,
  };
};
