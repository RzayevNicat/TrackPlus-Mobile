import type * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { LocationStatus } from '@/api/locations';
import { isManagerSession } from '@/auth/managerSession';

import { TRACKING_TASK, stopBackground } from './background';
import { runCheck } from './check';
import { GPS_WATCH_TASK } from './gpsWatch';
import { submitPoint } from './report';
import { evaluate, needsRefresh } from './schedule';
import { loadState } from './state';
import { refreshTracking } from './trackingService';

/**
 * İndi göndəriş olmalıdırmı; izləmə bitibsə onu özü dayandırır.
 * İş saatı xaricində (iş saatı indi bitib və ya oyanma alarmı işləyib) qərarı təzə my-config verir. Telefonun saatı
 * dəyişdirilə bilər, ona görə "hələ tezdir" deyə yoxlama atlanmır.
 */
const isTrackingNow = async (): Promise<boolean> => {
  // Moderator / direktorun lokasiyası heç vaxt götürülmür (məs. işçi sonradan moderator edilibsə)
  if (await isManagerSession()) {
    await stopBackground();
    return false;
  }
  const state = await loadState();
  const { phase } = evaluate(state);
  // Gecə yarısından sonra da: gözləyən iş saatı dəyişikliyi qüvvəyə minmiş ola bilər
  if (phase === 'offShift' || phase === 'waiting' || (phase === 'active' && needsRefresh(state))) return (await refreshTracking()) === 'active';
  if (phase === 'active') return true;
  await stopBackground();
  return false;
};

/**
 * Arxa fon tapşırığı. Modul səviyyəsində təyin olunmalıdır, ona görə kök layout-dan import edilir.
 * Expo Go-da arxa fon lokasiyası işləmir: yalnız development / real build-də.
 */
TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TRACKING_TASK, async ({ data, error }) => {
  if (!(await isTrackingNow())) return;

  if (error) {
    // Yalnız iOS: Android-də expo-location xəta ötürmür, orada GPS_WATCH_TASK işləyir
    if (await runCheck()) await refreshTracking();
    return;
  }
  const last = data?.locations?.[data.locations.length - 1];
  if (!last) return;
  if (await submitPoint(LocationStatus.Received, last.coords)) await refreshTracking();
});

/**
 * Android: GPS söndürülüb-yandırılanda, göndəriş vaxtı çatanda, iş saatı bitəndə və növbəti iş saatı başlayanda
 * native tərəf işə salır (modules/gps-watch)
 */
TaskManager.defineTask(GPS_WATCH_TASK, async () => {
  if ((await isTrackingNow()) && (await runCheck())) await refreshTracking();
});
