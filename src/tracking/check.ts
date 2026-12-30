import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { LocationStatus } from '@/api/locations';
import { withTimeout } from '@/utils/withTimeout';

import { showLocationNotice, updateGpsNotice } from './gpsNotice';
import { scheduleGpsCheck } from './gpsWatch';
import { submitPoint, type SubmitResult } from './report';
import { evaluate, isDue } from './schedule';
import { loadState } from './state';

/** Android arxa fon işinə 15 saniyə verir: göndərişə də vaxt qalmalıdır */
const FIX_TIMEOUT_MS = 10_000;

/**
 * İnterval bitəndə və ya GPS söndürülüb-yandırılanda işləyir.
 * İnterval keçibsə: lokasiya alınırsa nöqtə, alınmırsa (GPS sönülüdür və ya nöqtə gəlmir) status 1 göndərilir
 * və userə hər intervalda bildiriş göstərilir.
 * @param force interval gözlənilmir (server oyatma push-u göndərib)
 * @returns göndərişin nəticəsi (bax: SubmitResult); null deyilsə çağıran my-config-i yeniləyir
 */
export const runCheck = async (force = false): Promise<SubmitResult> => {
  const state = await loadState();
  if (!state || evaluate(state).phase !== 'active') return null;

  const due = force || isDue(state);
  const gpsOn = await Location.hasServicesEnabledAsync();
  const turnedOff = await updateGpsNotice(gpsOn);

  let result: SubmitResult = null;
  if (!gpsOn) {
    if (due && !turnedOff) await showLocationNotice(false);
    // iOS GPS sönülü ikən tətbiqi bir daha oyatmır: intervalı gözləmək olmaz
    result = await submitPoint(LocationStatus.Unavailable, undefined, force || (turnedOff && Platform.OS === 'ios'));
  } else if (due) {
    try {
      const { coords } = await withTimeout(
        // Arxa planda sistem pəncərəsi göstərilə bilməz
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: false }),
        FIX_TIMEOUT_MS,
      );
      result = await submitPoint(LocationStatus.Received, coords, force);
    } catch {
      // Nöqtə gözlənilərkən iş saatı bitibsə bildiriş göstərilmir
      if (evaluate(state).phase === 'active') await showLocationNotice(true);
      result = await submitPoint(LocationStatus.Unavailable, undefined, force);
    }
  }

  const latest = await loadState();
  if (latest && evaluate(latest).phase === 'active') await scheduleGpsCheck(latest, gpsOn);
  return result;
};
