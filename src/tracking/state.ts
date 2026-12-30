import * as SecureStore from 'expo-secure-store';

import type { TrackingState } from './schedule';

const KEY = 'gps.trackingState';
const GPS_OFF_KEY = 'gps.off';

/** iOS: ekran kilidli ikən də (arxa fon lokasiyası, push) oxunmalıdır; standart qayda yalnız kilid açıq ikən icazə verir */
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };
let memory: TrackingState | null = null;
let memoryGpsOff = false;
let secure: boolean | null = null;

const isSecure = async () => {
  if (secure === null) {
    try {
      secure = await SecureStore.isAvailableAsync();
    } catch {
      secure = false;
    }
  }
  return secure;
};

/** Arxa fon tapşırığı ayrıca JS kontekstində işləyə bilər: vəziyyət diskdə (SecureStore) saxlanılır */
export const loadState = async (): Promise<TrackingState | null> => {
  if (!(await isSecure())) return memory;
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as TrackingState) : null;
  } catch {
    return null;
  }
};

export const saveState = async (state: TrackingState | null): Promise<void> => {
  memory = state;
  if (!(await isSecure())) return;
  if (state) await SecureStore.setItemAsync(KEY, JSON.stringify(state), OPTIONS);
  else await SecureStore.deleteItemAsync(KEY);
};

/** Son yoxlamada GPS sönülü idimi (GPS-in söndürüldüyü anı tapmaq üçün) */
export const loadGpsOff = async (): Promise<boolean> => {
  if (!(await isSecure())) return memoryGpsOff;
  try {
    return (await SecureStore.getItemAsync(GPS_OFF_KEY)) === '1';
  } catch {
    return memoryGpsOff;
  }
};

export const saveGpsOff = async (off: boolean): Promise<void> => {
  memoryGpsOff = off;
  try {
    if (await isSecure()) await SecureStore.setItemAsync(GPS_OFF_KEY, off ? '1' : '0', OPTIONS);
  } catch {
    // ignore
  }
};
