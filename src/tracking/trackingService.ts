import * as Location from 'expo-location';
import { AppState, Platform } from 'react-native';

import { locationService, type TrackingConfigDTO } from '@/api/locations';
import { tokenStorage } from '@/api/tokenStorage';
import { isManagerSession } from '@/auth/managerSession';
import { IS_EXPO_GO } from '@/permissions/permissions';

import { TRACKING_TASK, stopBackground, stopLocationUpdates } from './background';
import { runCheck } from './check';
import { BOUNDARY_MARGIN_MS, scheduleGpsCheck, scheduleWakeUp } from './gpsWatch';
import { startTrackingService } from './nativeService';
import { buildState, evaluate, type TrackingPhase, type TrackingState } from './schedule';
import { loadState, saveState } from './state';
import { getTrackingPhase, setTrackingPhase } from './trackingPhase';

/** Sərhəd anı keçib, amma server hələ yeni vəziyyətə keçməyib */
const BOUNDARY_RETRY_MS = 60_000;
/** İş saatı xaricində my-config alınmayıb (şəbəkə yoxdur) və növbəti başlama anı bilinmir */
const OFFLINE_RETRY_MS = 5 * 60_000;
const MAX_TIMEOUT_MS = 2_147_000_000;

let loop: ReturnType<typeof setInterval> | null = null;
let loopIntervalMs = 0;

const stopLoop = () => {
  if (loop) clearInterval(loop);
  loop = null;
  loopIntervalMs = 0;
};

const checkOnce = async () => {
  if (await runCheck()) await refreshTracking();
};

const runLoop = (intervalMs: number) => {
  stopLoop();
  loopIntervalMs = intervalMs;
  loop = setInterval(() => void checkOnce(), intervalMs);
};

/** Ön plan rejimi (Expo Go və ya arxa fon başlamayanda): tətbiq açıq olduqca interval ilə nöqtə göndərir */
const startLoop = (intervalMs: number) => {
  if (loop && loopIntervalMs === intervalMs) return;
  runLoop(intervalMs);
  void checkOnce();
};

/**
 * Bu prosesdə lokasiya yenilənməsi hansı interval ilə başladılıb. null: hələ başladılmayıb və ya GPS sönülü ikən
 * başladılıb (belə tapşırıq nöqtə almır)
 */
let startedIntervalMs: number | null = null;

/** İzləməni tam dayandırır və yaddaşı təmizləyir (çıxışda / vaxt bitəndə) */
export const stopTracking = async (): Promise<void> => {
  stopLoop();
  setBoundaryTimer(null);
  setTrackingPhase(null);
  await stopBackground();
  await saveState(null);
};

/** Tətbiq açıq ikən növbəti sərhəd anında (iş saatının başlaması / bitməsi) my-config yenilənir */
let boundaryTimer: ReturnType<typeof setTimeout> | null = null;
const setBoundaryTimer = (delayMs: number | null) => {
  if (boundaryTimer) clearTimeout(boundaryTimer);
  boundaryTimer = delayMs === null ? null : setTimeout(() => void refreshTracking(), Math.min(delayMs, MAX_TIMEOUT_MS));
};

interface SyncResult {
  phase: TrackingPhase;
  /** my-config neçə ms sonra yenidən yoxlanmalıdır, yoxdursa null */
  nextCheckMs: number | null;
}

/**
 * Göndəriş vaxtı deyil: GPS, taymerlər və bildiriş dayandırılır, qalan yeganə iş növbəti sərhəddə bir oyanmadır.
 * @param retryMs sərhəd anı keçibsə nə qədər sonra yenidən yoxlansın
 */
const pause = async (state: TrackingState, retryMs: number, retryIfUnknown: boolean): Promise<SyncResult> => {
  const { phase, nextCheckMs } = evaluate(state);
  stopLoop();
  let wakeMs: number | null = null;
  if (nextCheckMs !== null) wakeMs = nextCheckMs > 0 ? nextCheckMs + BOUNDARY_MARGIN_MS : retryMs;
  else if (retryIfUnknown && phase === 'offShift') wakeMs = retryMs;

  if (wakeMs === null) await stopBackground();
  else {
    await stopLocationUpdates();
    await scheduleWakeUp(wakeMs);
  }
  if (phase === 'ended' || phase === 'off') await saveState({ ...state, groupId: null });
  return { phase, nextCheckMs: wakeMs };
};

/**
 * Serverdən gələn konfiqurasiyanı tətbiq edir: lazım olanda izləməni başladır / dayandırır.
 * @param receivedAtMs cavabın gəldiyi telefon vaxtı (server vaxtı ilə fərqi hesablamaq üçün)
 */
const syncTracking = async (cfg: TrackingConfigDTO, receivedAtMs: number): Promise<SyncResult> => {
  const previous = await loadState();
  const next = buildState(cfg, receivedAtMs, previous);
  // ServerTime oxunmadı: cavab gəlməmiş kimi davranılır
  if (!next) return applySavedState();
  await saveState(next);
  const { phase, nextCheckMs: untilEndMs } = evaluate(next);
  if (phase !== 'active') return pause(next, BOUNDARY_RETRY_MS, false);
  const nextCheckMs = untilEndMs !== null ? untilEndMs + BOUNDARY_MARGIN_MS : null;

  const fg = await Location.getForegroundPermissionsAsync();
  if (!fg.granted) {
    // lokasiya icazəsi yoxdur
    return { phase, nextCheckMs };
  }

  let background = false;
  if (!IS_EXPO_GO) {
    try {
      const bg = await Location.getBackgroundPermissionsAsync();
      if (bg.granted) {
        const running = await Location.hasStartedLocationUpdatesAsync(TRACKING_TASK);
        // Interval dəyişibsə yeni parametrlərlə yenidən çağırılır. Əvvəlcə dayandırılmır: arxa fonda servisin yenidən
        // başlaması mümkün olmaya bilər (xəta atır). Onda köhnə servis işləyir, yeni intervalı isDue və native alarm
        // saxlayır, servisin özü tətbiq açılanda yenilənir.
        if (!running || startedIntervalMs !== next.intervalMs) {
          const options: Location.LocationTaskOptions = {
            accuracy: Location.Accuracy.Balanced,
            // Android interval qədər gözləyir; iOS bu parametri nəzərə almır, tapşırıq özü interval ilə süzür
            timeInterval: next.intervalMs,
            distanceInterval: 0,
            pausesUpdatesAutomatically: false,
            showsBackgroundLocationIndicator: true,
            foregroundService: {
              notificationTitle: 'Lokasiya izləmə aktivdir',
              notificationBody: 'Lokasiyanız təyin olunmuş interval ilə göndərilir.',
            },
          };
          // expo-location arxa fonda servisi başlatmır, bunu native modul edir. O da bacarmasa expo xəta atır
          const started = AppState.currentState !== 'active' && (await startTrackingService(TRACKING_TASK, options));
          if (!started) await Location.startLocationUpdatesAsync(TRACKING_TASK, options);
          startedIntervalMs = (await Location.hasServicesEnabledAsync()) ? next.intervalMs : null;
        }
        background = true;
      }
    } catch {
      // arxa fon başlamadı: aşağıda ön plan rejiminə keçilir
    }
  }

  // Android arxa fonda foreground service-ə yalnız istisna hallarda icazə verir (batareya "Unrestricted", yüksək
  // prioritetli push). İcazə vermirsə nöqtələri native alarm götürür (GPS_WATCH_TASK), tətbiq açılanda tam rejimə keçilir.
  if (background || AppState.currentState !== 'active') stopLoop();
  else startLoop(next.intervalMs);
  await scheduleGpsCheck(next, await Location.hasServicesEnabledAsync(), true);
  return { phase, nextCheckMs };
};

/** my-config alınmadı: saxlanmış vəziyyətlə davam edilir, amma iş saatı bitibsə göndəriş yenə də dayandırılır */
const applySavedState = async (): Promise<SyncResult> => {
  const state = await loadState();
  const { phase, nextCheckMs } = evaluate(state);
  if (state && (phase === 'offShift' || phase === 'waiting')) return pause(state, OFFLINE_RETRY_MS, true);
  return { phase, nextCheckMs: phase === 'active' && nextCheckMs !== null ? nextCheckMs + BOUNDARY_MARGIN_MS : null };
};

const refresh = async (): Promise<TrackingPhase> => {
  if (!(await tokenStorage.getTokens()) || (await isManagerSession())) return 'off';
  const sessionId = tokenStorage.sessionId();
  // Cavab gələnə qədər ekranlar saxlanmış vəziyyəti bilsin
  if (getTrackingPhase() === null) {
    const saved = await loadState();
    if (saved) setTrackingPhase(evaluate(saved).phase, saved.nextShiftMs ?? null);
  }

  let cfg: TrackingConfigDTO | null = null;
  try {
    cfg = await locationService.getMyConfig();
  } catch {
    // aşağıda saxlanmış vəziyyət tətbiq olunur
  }
  // Sorğu gedərkən çıxış edilib: izləmə yenidən başladılmır
  if (sessionId !== tokenStorage.sessionId()) return 'off';
  const { phase, nextCheckMs } = cfg ? await syncTracking(cfg, Date.now()) : await applySavedState();
  if (sessionId !== tokenStorage.sessionId()) {
    await stopTracking();
    return 'off';
  }
  setBoundaryTimer(nextCheckMs);
  const state = await loadState();
  setTrackingPhase(phase, phase === 'offShift' ? (state?.nextShiftMs ?? null) : null);
  return phase;
};

let running: Promise<TrackingPhase> | null = null;

/**
 * my-config-i yükləyir və tətbiq edir. İzləmənin yeganə giriş nöqtəsidir: tətbiq açılanda, girişdən sonra, hər push-dan
 * sonra, iş saatının başlama / bitmə anında, hər göndərişdən və 917 / 930 cavabından sonra çağırılır.
 * Paralel çağırışlar bir sorğu göndərir. Xəta atmır.
 */
export const refreshTracking = (): Promise<TrackingPhase> => {
  running ??= refresh()
    .catch(async () => evaluate(await loadState()).phase)
    .finally(() => {
      running = null;
    });
  return running;
};

export type SendNowResult = 'inactive' | 'rejected' | 'sent' | 'failed';

/**
 * my-config-i yeniləyir və izləmə aktivdirsə interval gözləmədən bir nöqtə göndərir; interval bu andan yenidən sayılır.
 * Aktiv deyilsə heç nə göndərilmir: növbəti iş saatına oyanmanı refreshTracking özü planlaşdırır.
 * Android arxa fonda izləmə servisi də yenidən başladılır ki, itmiş və ya silinmiş daimi bildiriş qayıtsın.
 */
export const sendNow = async (): Promise<SendNowResult> => {
  if (Platform.OS === 'android' && AppState.currentState !== 'active') startedIntervalMs = null;
  if ((await refreshTracking()) !== 'active') return 'inactive';
  const before = (await loadState())?.lastSentMs ?? 0;
  const result = await runCheck(true);
  if (result) await refreshTracking();
  if (result === 'rejected') return 'rejected';
  if (!result && ((await loadState())?.lastSentMs ?? 0) <= before) return 'failed';
  // Native alarmı submitPoint yenidən qurub, ön plan taymeri də bu andan başlamalıdır
  if (loop) runLoop(loopIntervalMs);
  return 'sent';
};
