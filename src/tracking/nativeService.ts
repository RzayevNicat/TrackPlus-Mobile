import { requireOptionalNativeModule } from 'expo';
import type { LocationTaskOptions } from 'expo-location';

/** Yalnız Android build-də var (modules/gps-watch); iOS, Expo Go və köhnə build-lərdə bu funksiya yoxdur */
const native = requireOptionalNativeModule<{
  startTrackingServiceAsync?(taskName: string, options: LocationTaskOptions): Promise<boolean>;
}>('GpsWatch');

/**
 * Tətbiq arxa fonda ikən daimi izləmə bildirişini və lokasiya yenilənməsini başladır. Xəta atmır.
 * @returns false: modul yoxdur və ya Android icazə vermədi, heç nə dəyişməyib
 */
export const startTrackingService = async (taskName: string, options: LocationTaskOptions): Promise<boolean> => {
  try {
    return (await native?.startTrackingServiceAsync?.(taskName, options)) ?? false;
  } catch {
    return false;
  }
};
