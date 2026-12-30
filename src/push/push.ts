/**
 * Push bildirişlər: native FCM (@react-native-firebase/messaging).
 * EpostKuryer tətbiqindəki məntiqin eynisi: FCM token backend-ə göndərilir, çıxışda Firebase-də ləğv edilir.
 * Firebase modulu yoxdursa (Expo Go, google-services.json yoxdur) bütün funksiyalar səssiz boşdur.
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { PermissionsAndroid, Platform } from 'react-native';

import { handleLiveRequest, isLiveRequest } from '@/tracking/liveRequest';
import { refreshTracking } from '@/tracking/trackingService';
import { handleWakeUp, isWakeUp } from '@/tracking/wakeUp';

import { setPushStatus } from './pushStatus';

type FirebaseMessaging = typeof import('@react-native-firebase/messaging');
type Unsubscribe = () => void;

export interface PushPayload {
  type?: string;
  title?: string;
  body?: string;
}

let lib: FirebaseMessaging | null | undefined;
let instance: ReturnType<FirebaseMessaging['getMessaging']> | null = null;

/** Firebase modulunu bir dəfə yükləyir; mövcud deyilsə null (Expo Go, konfiqurasiya faylı yoxdur) */
const messaging = () => {
  if (lib === undefined) {
    lib = null;
    if (Constants.executionEnvironment !== ExecutionEnvironment.StoreClient) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const m = require('@react-native-firebase/messaging') as FirebaseMessaging;
        instance = m.getMessaging();
        lib = m;
        setPushStatus({ firebase: 'Qoşulub' });
      } catch {
        lib = null;
        setPushStatus({ firebase: 'Qoşulmayıb (build-də google-services.json yoxdur)' });
      }
    } else {
      setPushStatus({ firebase: 'Expo Go-da işləmir' });
    }
  }
  return lib && instance ? { m: lib, i: instance } : null;
};

export const isPushAvailable = () => messaging() !== null;

const toPayload = (message: {
  data?: { [key: string]: string | object } | undefined;
  notification?: { title?: string; body?: string };
}): PushPayload => ({
  type: typeof message.data?.type === 'string' ? message.data.type : undefined,
  title: message.notification?.title,
  body: message.notification?.body,
});

/** Bildiriş icazəsi: iOS və Android 13+ üçün sorğu */
export async function requestNotificationPermission(): Promise<boolean> {
  const fb = messaging();
  if (!fb) return false;
  try {
    if (Platform.OS === 'android') {
      if (Number(Platform.Version) >= 33) {
        const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
        return res === PermissionsAndroid.RESULTS.GRANTED;
      }
      return true;
    }
    const status = await fb.m.requestPermission(fb.i);
    return status === fb.m.AuthorizationStatus.AUTHORIZED || status === fb.m.AuthorizationStatus.PROVISIONAL;
  } catch {
    return false;
  }
}

/** Cihazın FCM token-i (icazə də istənilir). Mövcud deyilsə və ya alınmadısa null */
export async function getFcmToken(): Promise<string | null> {
  const fb = messaging();
  if (!fb) return null;
  try {
    setPushStatus({ permission: (await requestNotificationPermission()) ? 'Verilib' : 'Verilməyib' });
    if (Platform.OS === 'ios') await fb.m.registerDeviceForRemoteMessages(fb.i);
    const token = (await fb.m.getToken(fb.i)) || null;
    setPushStatus({ token: token ? 'Alınıb' : 'Boş gəldi' });
    return token;
  } catch (e) {
    const code = (e as { code?: unknown } | null)?.code;
    setPushStatus({ token: `Alınmadı (${typeof code === 'string' ? code : 'naməlum xəta'})` });
    return null;
  }
}

/**
 * Çıxışda cihazın FCM token-ini Firebase-də ləğv edir: çıxış etmiş istifadəçiyə bildiriş getmir.
 * Növbəti girişdə getToken() yeni token yaradır. Xəta atmır.
 */
export async function deleteFcmToken(): Promise<void> {
  const fb = messaging();
  if (!fb) return;
  try {
    await fb.m.deleteToken(fb.i);
  } catch {
    // ignore
  }
}

/** Firebase token yeniləyəndə çağırılır (yeni token dərhal backend-ə göndərilməlidir) */
export function onFcmTokenRefresh(cb: (token: string) => void): Unsubscribe {
  const fb = messaging();
  return fb ? fb.m.onTokenRefresh(fb.i, cb) : () => {};
}

/** İstifadəçiyə göstərilməyən push-lar: canlı lokasiya sorğusu və oyatma. Başqa push-dursa null */
const handleSilentPush = (data: Record<string, unknown> | undefined): Promise<void> | null => {
  if (isLiveRequest(data)) return handleLiveRequest(data);
  if (isWakeUp(data)) return handleWakeUp();
  return null;
};

/** Tətbiq AÇIQ ikən gələn push (OS bu halda bildiriş göstərmir). Səssiz push-lar istifadəçiyə göstərilmir. */
export function onForegroundPush(cb: (p: PushPayload) => void): Unsubscribe {
  const fb = messaging();
  if (!fb) return () => {};
  return fb.m.onMessage(fb.i, (msg) => {
    if (handleSilentPush(msg.data)) return;
    // Push iş saatının dəyişməsi haqqında ola bilər
    void refreshTracking();
    cb(toPayload(msg));
  });
}

/** Arxa plandakı tətbiqdə bildirişə toxunuldu */
export function onPushOpened(cb: (p: PushPayload) => void): Unsubscribe {
  const fb = messaging();
  return fb ? fb.m.onNotificationOpenedApp(fb.i, (msg) => cb(toPayload(msg))) : () => {};
}

/** Tətbiq tam bağlı ikən bildirişə toxunub açılıbsa həmin push-u qaytarır */
export async function getInitialPush(): Promise<PushPayload | null> {
  const fb = messaging();
  if (!fb) return null;
  try {
    const msg = await fb.m.getInitialNotification(fb.i);
    return msg ? toPayload(msg) : null;
  } catch {
    return null;
  }
}

/**
 * Arxa planda/bağlı tətbiq üçün handler. Adi bildirişi OS özü göstərir, canlı lokasiya sorğusuna və oyatmaya burada cavab verilir,
 * qalan push-larda my-config yenilənir
 * (Promise bitənə qədər sistem tətbiqi oyaq saxlayır).
 * Kökdəki index.js-dən çağırılır: tətbiq bağlı ikən Android JS-i ekransız işə salır və
 * expo-router `_layout`-u yükləmir, ona görə handler mütləq entry faylında qeydə alınmalıdır.
 */
export function registerBackgroundHandler(): void {
  const fb = messaging();
  fb?.m.setBackgroundMessageHandler(fb.i, async (msg) => {
    await (handleSilentPush(msg.data) ?? refreshTracking());
  });
}
