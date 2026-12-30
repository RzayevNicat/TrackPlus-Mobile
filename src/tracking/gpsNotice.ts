import * as Notifications from 'expo-notifications';

import { ensureNotificationChannel } from '@/permissions/permissions';

import { loadGpsOff, saveGpsOff } from './state';

const NOTICE_ID = 'gps-off';

// Tətbiq açıq olanda sistem bildirişi susdurur: yalnız lokasiya bildirişi orada da göstərilir
Notifications.setNotificationHandler({
  handleNotification: async ({ request }) => {
    const show = request.identifier === NOTICE_ID;
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
  },
});

/** Lokasiya alına bilməyəndə userə bildiriş göstərir (əvvəlkini əvəz edir). Xəta atmır. */
export const showLocationNotice = async (gpsOn: boolean): Promise<void> => {
  try {
    await ensureNotificationChannel();
    await Notifications.scheduleNotificationAsync({
      identifier: NOTICE_ID,
      content: gpsOn
        ? { title: 'Lokasiya alına bilmir', body: 'Lokasiyanız göndərilmir. GPS-i və lokasiya icazəsini yoxlayın.' }
        : { title: 'GPS söndürülüb', body: 'Lokasiyanız göndərilmir. Davam etmək üçün GPS-i yandırın.' },
      trigger: { channelId: 'default' },
    });
  } catch {
    // bildiriş icazəsi yoxdur
  }
};

/** Lokasiya yenidən alınanda bildirişi silir. Xəta atmır. */
export const hideLocationNotice = async (): Promise<void> => {
  try {
    await Notifications.dismissNotificationAsync(NOTICE_ID);
  } catch {
    // ignore
  }
};

/**
 * GPS söndürülən anda bildiriş göstərir, yandırılanda onu silir. Xəta atmır.
 * @returns GPS məhz indi söndürülübsə true
 */
export const updateGpsNotice = async (gpsOn: boolean): Promise<boolean> => {
  const wasOff = await loadGpsOff();
  if (wasOff === !gpsOn) return false;
  await saveGpsOff(!gpsOn);
  if (gpsOn) await hideLocationNotice();
  else await showLocationNotice(false);
  return !gpsOn;
};
