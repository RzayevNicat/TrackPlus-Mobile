import { requireOptionalNativeModule } from 'expo';

/** Yalnız Android build-də var (modules/gps-watch); iOS, Expo Go və köhnə build-lərdə bu funksiyalar yoxdur */
const native = requireOptionalNativeModule<{
  isBatteryUnrestrictedAsync?(): Promise<boolean>;
  requestBatteryUnrestrictedAsync?(): Promise<void>;
}>('GpsWatch');

export const BATTERY_SUPPORTED = !!native?.isBatteryUnrestrictedAsync && !!native.requestBatteryUnrestrictedAsync;

/** Batareya rejimi "Unrestricted"-dirmi. Yoxlamaq mümkün deyilsə true: istifadəçi tətbiqdən kənarda qalmasın */
export const isBatteryUnrestricted = async (): Promise<boolean> => {
  try {
    return (await native?.isBatteryUnrestrictedAsync?.()) ?? true;
  } catch {
    return true;
  }
};

/** Sistem pəncərəsini, o yoxdursa tətbiqin ayarlar səhifəsini açır */
export const requestBatteryUnrestricted = async (): Promise<void> => {
  await native?.requestBatteryUnrestrictedAsync?.();
};
