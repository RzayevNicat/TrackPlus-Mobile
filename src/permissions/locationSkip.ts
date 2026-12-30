import * as SecureStore from 'expo-secure-store';

const KEY = 'permissions.locationSkippedBy';

/** "İndi yox" seçmiş istifadəçinin id-si: eyni telefonda başqa işçi girsə, ondan yenidən soruşulur */
let memory: string | null = null;

/** Bu istifadəçi lokasiya addımında "İndi yox" seçibmi. Xəta atmır. */
export const loadLocationSkipped = async (userId: string): Promise<boolean> => {
  try {
    memory = (await SecureStore.getItemAsync(KEY)) ?? memory;
  } catch {
    // yaddaş oxunmadı: bu açılışdakı seçim qalır
  }
  return memory === userId;
};

/** Seçimi yadda saxlayır ki, icazə ekranı hər açılışda tətbiqi bağlamasın. Xəta atmır. */
export const saveLocationSkipped = async (userId: string): Promise<void> => {
  memory = userId;
  try {
    await SecureStore.setItemAsync(KEY, userId);
  } catch {
    // ignore
  }
};

/** İcazə veriləndə seçim silinir: icazə sonradan söndürülsə ekran yenidən göstərilir. Xəta atmır. */
export const clearLocationSkipped = async (): Promise<void> => {
  if (memory === null) return;
  memory = null;
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    // ignore
  }
};
