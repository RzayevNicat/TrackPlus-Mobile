import { Linking, Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';

import { BATTERY_SUPPORTED, isBatteryUnrestricted, requestBatteryUnrestricted } from './battery';

const ALL_STEPS = ['gps', 'foreground', 'background', 'battery', 'notifications'] as const;
export type PermissionStep = (typeof ALL_STEPS)[number];

/** Batareya addımı yalnız Android-də var */
export const STEPS: readonly PermissionStep[] = ALL_STEPS.filter((key) => key !== 'battery' || BATTERY_SUPPORTED);

export interface StepStatus {
  granted: boolean;
  canAskAgain: boolean;
  /** Expo Go-da yoxlanmayan addım */
  skipped?: boolean;
}

export type PermissionStatus = Record<PermissionStep, StepStatus>;

// Expo Go-da arxa fon lokasiyası işləmir: onun Info.plist-ində "Always" açarı və
// background rejimi yoxdur. Expo Go-da bu addım keçilir ki, qalan axın test oluna bilsin.
// Development build və ya real build-də addım məcburidir.
export const IS_EXPO_GO = isRunningInExpoGo();

type NotificationPermission = Awaited<ReturnType<typeof Notifications.getPermissionsAsync>>;

// Bildiriş icazəsi: `granted` sahəsi bəzi Android cihazlarında ayarlardan sonra gec/səhv gəlir,
// ona görə status və Android bildiriş əhəmiyyəti (importance) də nəzərə alınır.
function notificationStep(n: NotificationPermission): StepStatus {
  const importance = n.android?.importance;
  const granted =
    n.granted ||
    n.status === 'granted' ||
    (Platform.OS === 'android' && typeof importance === 'number' && importance > 0);
  // Expo Go-da (Android) bildirişlər dəstəklənmir: addım keçilir, development build-də məcburidir
  if (!granted && IS_EXPO_GO && Platform.OS === 'android') return { granted: true, canAskAgain: false, skipped: true };
  return { granted, canAskAgain: n.canAskAgain };
}

// Hər icazənin indiki vəziyyəti: { granted, canAskAgain }
export async function checkPermissions(): Promise<PermissionStatus> {
  const [gpsOn, fg, bg, battery, notif] = await Promise.all([
    Location.hasServicesEnabledAsync(),
    Location.getForegroundPermissionsAsync(),
    IS_EXPO_GO ? Promise.resolve(null) : Location.getBackgroundPermissionsAsync(),
    isBatteryUnrestricted(),
    Notifications.getPermissionsAsync(),
  ]);

  return {
    gps: { granted: gpsOn, canAskAgain: true },
    foreground: { granted: fg.granted, canAskAgain: fg.canAskAgain },
    background:
      IS_EXPO_GO || !bg
        ? { granted: true, canAskAgain: false, skipped: true }
        : { granted: bg.granted, canAskAgain: bg.canAskAgain },
    battery: { granted: battery, canAskAgain: true },
    notifications: notificationStep(notif),
  };
}

export function allGranted(status: PermissionStatus | null): boolean {
  return !!status && STEPS.every((key) => status[key].granted);
}

export function openAppSettings(): Promise<void> {
  return Linking.openSettings();
}

async function enableGps(): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      // Android "Lokasiyanı aç" sistem pəncərəsini göstərir.
      await Location.enableNetworkProviderAsync();
      return;
    } catch {
      try {
        await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
        return;
      } catch {
        // aşağıda ümumi ayarlar açılır
      }
    }
  }
  // iOS lokasiya xidmətləri səhifəsinə birbaşa keçid vermir, tətbiq ayarları açılır.
  await Linking.openSettings();
}

export async function ensureNotificationChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    // Android 13+ bildiriş icazəsi pəncərəsi yalnız kanal olanda görünür.
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Əsas bildirişlər',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

// Bir addımı istəyir. İcazə artıq soruşula bilmirsə, ayarları açır.
export async function requestStep(step: PermissionStep, status: PermissionStatus | null): Promise<void> {
  const current = status?.[step];
  if (step !== 'gps' && current && !current.granted && !current.canAskAgain) {
    await openAppSettings();
    return;
  }

  switch (step) {
    case 'gps':
      await enableGps();
      break;
    case 'foreground':
      await Location.requestForegroundPermissionsAsync();
      break;
    case 'background':
      // Android 11+ burada sistem ayarlarını açır: "Həmişə icazə ver" seçilməlidir.
      await Location.requestBackgroundPermissionsAsync();
      break;
    case 'battery':
      await requestBatteryUnrestricted();
      break;
    case 'notifications':
      await ensureNotificationChannel();
      await Notifications.requestPermissionsAsync();
      break;
  }
}
