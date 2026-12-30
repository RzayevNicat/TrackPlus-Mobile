import * as Location from 'expo-location';
import { AppState, Platform } from 'react-native';

import { LocationStatus, locationService } from '@/api/locations';
import { tokenStorage } from '@/api/tokenStorage';
import { isManagerSession } from '@/auth/managerSession';
import { setPushStatus } from '@/push/pushStatus';
import { serverNow } from '@/utils/serverClock';
import { withTimeout } from '@/utils/withTimeout';

import { showLocationNotice } from './gpsNotice';
import { markRejected } from './report';
import { evaluate, parseServerMs, serverNowMs, type TrackingPhase } from './schedule';
import { loadState } from './state';
import { refreshTracking } from './trackingService';

export const LIVE_REQUEST_TYPE = 'live_location_request';

type PushData = Record<string, unknown> | undefined;

export const isLiveRequest = (data: PushData): boolean => data?.type === LIVE_REQUEST_TYPE;

const MAX_FIX_MS = 25_000;
const IOS_BACKGROUND_FIX_MS = 15_000;
const MIN_FIX_MS = 5_000;
const SEND_RESERVE_MS = 5_000;
/** Sorğunun vaxtı məhduddur: my-config bundan çox gözlənilmir */
const CONFIG_TIMEOUT_MS = 5_000;

const fixTimeoutMs = (timeoutSeconds: unknown): number => {
  const max = Platform.OS === 'ios' && AppState.currentState !== 'active' ? IOS_BACKGROUND_FIX_MS : MAX_FIX_MS;
  const seconds = Number(timeoutSeconds);
  if (!Number.isFinite(seconds) || seconds <= 0) return max;
  return Math.min(max, Math.max(MIN_FIX_MS, seconds * 1000 - SEND_RESERVE_MS));
};

const readFreshPoint = async (timeoutMs: number): Promise<{ latitude: number; longitude: number } | null> => {
  try {
    const { coords } = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }),
      timeoutMs,
    );
    return { latitude: coords.latitude, longitude: coords.longitude };
  } catch {
    return null;
  }
};

/** Saxlanmış vəziyyət "göndər" demirsə qərardan əvvəl my-config yenilənir (iş saatı dəyişmiş ola bilər) */
const currentPhase = async (): Promise<TrackingPhase> => {
  const { phase } = evaluate(await loadState());
  if (phase === 'active') return phase;
  return withTimeout(refreshTracking(), CONFIG_TIMEOUT_MS).catch(() => phase);
};

/** sentAt + timeoutSeconds keçib (server vaxtı ilə). Bu sahələr yoxdursa və ya oxunmursa sorğu etibarlı sayılır */
const isExpired = async (data: PushData): Promise<boolean> => {
  const sentMs = typeof data?.sentAt === 'string' ? parseServerMs(data.sentAt) : null;
  const seconds = Number(data?.timeoutSeconds);
  if (sentMs === null || !Number.isFinite(seconds) || seconds <= 0) return false;
  const state = await loadState();
  return (state ? serverNowMs(state) : serverNow()) > sentMs + seconds * 1000;
};

const handled = new Set<string>();

export const handleLiveRequest = async (data: PushData): Promise<void> => {
  const requestId = data?.requestId;
  if (typeof requestId !== 'string' || !requestId || handled.has(requestId)) return;
  handled.add(requestId);

  const note = (result: string) =>
    setPushStatus({ lastPush: `Canlı lokasiya: ${result} (${new Date().toLocaleTimeString('az-AZ')})` });
  try {
    if (!(await tokenStorage.getTokens()) || (await isManagerSession())) return;
    if (await isExpired(data)) {
      // Telefonun saatı sonradan dəyişdirilmiş ola bilər: server vaxtı my-config ilə dəqiqləşdirilir
      await withTimeout(refreshTracking(), CONFIG_TIMEOUT_MS).catch(() => {});
      if (await isExpired(data)) {
        note('vaxtı keçib, göndərilmədi');
        return;
      }
    }
    // Lokasiya yalnız qrup aktiv olanda oxunur: qrup bitibsə, başlamayıbsa və ya iş saatı deyilsə GPS-ə toxunulmur
    const phase = await currentPhase();
    if (phase !== 'active') {
      note(phase === 'offShift' ? 'iş saatı xaricində, göndərilmədi' : 'aktiv qrup yoxdur, göndərilmədi');
      return;
    }
    const gpsOn = await Location.hasServicesEnabledAsync();
    const point = gpsOn ? await readFreshPoint(fixTimeoutMs(data?.timeoutSeconds)) : null;
    if (!point) await showLocationNotice(gpsOn);
    await locationService.post({
      status: point ? LocationStatus.Received : LocationStatus.Unavailable,
      latitude: point?.latitude ?? null,
      longitude: point?.longitude ?? null,
      liveRequestId: requestId,
    });
    note(point ? 'göndərildi' : `${gpsOn ? 'nöqtə alınmadı' : 'GPS sönülüdür'}, status 1 göndərildi`);
  } catch (e) {
    note((await markRejected(e)) ? 'server qəbul etmədi (917 / 930)' : 'göndərilmədi');
  }
  // Hər push-dan sonra my-config yenilənir; cavab gecikməsin deyə göndərişdən sonra
  await refreshTracking();
};
