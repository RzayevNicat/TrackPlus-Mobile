import { Linking, Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';

import { BATTERY_SUPPORTED, isBatteryUnrestricted, requestBatteryUnrestricted } from './battery';

const ALL_STEPS = ['gps', 'foreground', 'background', 'battery', 'notifications'] as const;
export type PermissionStep = (typeof ALL_STEPS)[number];

/** Batareya addımı yalnız Android-də var */
export const STEPS: readonly PermissionStep[] = ALL_STEPS.filter((key) => key !== 'battery' || BATTERY_SUPPORTED);

export const STEP_TITLES: Record<PermissionStep, string> = {
  gps: 'GPS (lokasiya xidməti)',
  foreground: 'Lokasiya icazəsi',
  background: 'Arxa fonda lokasiya',
  battery: 'Batareya məhdudiyyətsiz',
  notifications: 'Bildirişlər',
};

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

/** Lokasiya icazələrinin ikisi də verilib (GPS-in açıq olması buraya daxil deyil) */
export function locationGranted(status: PermissionStatus): boolean {
  return status.foreground.granted && status.background.granted;
}

export function openAppSettings(): Promise<void> {
  return Linking.openSettings();
}

/** Android-in ümumi lokasiya ayarı. Açılmadısa false */
async function openLocationSettings(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
    return true;
  } catch {
    return false;
  }
}

/** Tətbiq verilmiş icazəni geri götürə bilmir: onun söndürüldüyü sistem ayarını açır */
export async function openDisableSettings(step: PermissionStep): Promise<void> {
  if (step === 'gps' && (await openLocationSettings())) return;
  await openAppSettings();
}

async function enableGps(): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      // Android "Lokasiyanı aç" sistem pəncərəsini göstərir.
      await Location.enableNetworkProviderAsync();
      return;
    } catch {
      if (await openLocationSettings()) return;
      // aşağıda ümumi ayarlar açılır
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
