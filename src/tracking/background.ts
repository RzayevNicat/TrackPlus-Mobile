import * as Location from 'expo-location';

import { hideLocationNotice, updateGpsNotice } from './gpsNotice';
import { stopGpsWatch } from './gpsWatch';

export const TRACKING_TASK = 'gps-tracking-location';

/** Arxa fon lokasiyasını dayandırır və "GPS-i yandırın" bildirişini silir (oyanma alarmına toxunmur). Xəta atmır. */
export const stopLocationUpdates = async (): Promise<void> => {
  await updateGpsNotice(true);
  await hideLocationNotice();
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TRACKING_TASK)) {
      await Location.stopLocationUpdatesAsync(TRACKING_TASK);
    }
  } catch {
    // ignore
  }
};

/** Hər şeyi dayandırır: lokasiya, GPS yoxlaması / oyanma alarmı, bildiriş. Xəta atmır. */
export const stopBackground = async (): Promise<void> => {
  await stopGpsWatch();
  await stopLocationUpdates();
};
