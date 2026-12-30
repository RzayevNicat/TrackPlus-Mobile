import { requireOptionalNativeModule } from 'expo';

import { evaluate, serverNowMs, type TrackingState } from './schedule';

/** Yalnız Android build-də var (modules/gps-watch); iOS və Expo Go-da null */
const native = requireOptionalNativeModule<{
  startAsync(taskName: string, intervalMs: number, nextAtMs: number): Promise<void>;
  stopAsync(taskName: string): Promise<void>;
}>('GpsWatch');

/** Sərhəd anında server də yeni vəziyyətə keçmiş olsun */
export const BOUNDARY_MARGIN_MS = 1_000;

export const GPS_WATCH_TASK = 'gps-watch';

/** GPS yanılıdırsa əvvəlcə adi lokasiya yenilənməsinin gəlməsi gözlənilir */
const GRACE_MS = 30_000;
/** İzləmə yeni başlayanda ilk nöqtə bu müddətdə getməyibsə yoxlama işləyir */
const FIRST_CHECK_MS = 20_000;

/**
 * Növbəti yoxlamanı native alarm ilə təyin edir (tətbiq arxa fonda və ya bağlı olanda da işləyir). Xəta atmır.
 * Son göndərişdən bir interval sonraya qoyulur; vaxt artıq keçibsə (məs. şəbəkə yoxdur) bir interval gözlənilir.
 * İş saatı daha tez bitirsə bitmə anına qoyulur ki, GPS vaxtında dayansın.
 * @param starting izləmə indi başlayır: hələ heç nə göndərilməyibsə tam interval gözlənilmir
 */
export const scheduleGpsCheck = async (state: TrackingState, gpsOn: boolean, starting = false): Promise<void> => {
  const remaining = state.lastSentMs + state.intervalMs - serverNowMs(state);
  const grace = gpsOn ? Math.min(GRACE_MS, state.intervalMs / 4) : 0;
  const first = starting && state.lastSentMs === 0 ? Math.min(FIRST_CHECK_MS, state.intervalMs) : null;
  const due = first ?? (remaining > 0 ? remaining + grace : state.intervalMs);
  const { nextCheckMs } = evaluate(state);
  const delay = nextCheckMs !== null ? Math.min(due, Math.max(nextCheckMs, 0) + BOUNDARY_MARGIN_MS) : due;
  try {
    await native?.startAsync(GPS_WATCH_TASK, state.intervalMs, Date.now() + delay);
  } catch {
    // ignore: native tərəf əvvəlki intervalla davam edir
  }
};

/**
 * İş saatı xaricində bir dənə oyanma: `delayMs` sonra native alarm GPS_WATCH_TASK-ı işə salır.
 * Alarm telefonun saatına yox, keçən müddətə (elapsedRealtime) baxır. Xəta atmır.
 */
export const scheduleWakeUp = async (delayMs: number): Promise<void> => {
  try {
    await native?.startAsync(GPS_WATCH_TASK, delayMs, Date.now() + delayMs);
  } catch {
    // ignore
  }
};

export const stopGpsWatch = async (): Promise<void> => {
  try {
    await native?.stopAsync(GPS_WATCH_TASK);
  } catch {
    // ignore
  }
};
