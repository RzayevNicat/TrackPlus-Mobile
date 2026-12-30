import * as SecureStore from 'expo-secure-store';

const KEY = 'permissions.batterySkipped';

let memory = false;

/** İstifadəçi batareya addımında "İndi yox" seçibmi. Xəta atmır. */
export const loadBatterySkipped = async (): Promise<boolean> => {
  try {
    if ((await SecureStore.getItemAsync(KEY)) === '1') memory = true;
  } catch {
    // yaddaş oxunmadı: bu açılışdakı seçim qalır
  }
  return memory;
};

/** Seçimi yadda saxlayır ki, batareya addımı hər açılışda təkrar soruşulmasın. Xəta atmır. */
export const saveBatterySkipped = async (): Promise<void> => {
  memory = true;
  try {
    await SecureStore.setItemAsync(KEY, '1');
  } catch {
    // ignore
  }
};
