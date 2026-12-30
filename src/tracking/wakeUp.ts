import { setPushStatus } from '@/push/pushStatus';

import { sendNow, type SendNowResult } from './trackingService';

export const WAKE_UP_TYPE = 'location_wake_up';

type PushData = Record<string, unknown> | undefined;

export const isWakeUp = (data: PushData): boolean => data?.type === WAKE_UP_TYPE;

const RESULT_LABELS: Record<SendNowResult, string> = {
  inactive: 'izləmə aktiv deyil, göndərilmədi',
  rejected: 'server qəbul etmədi (917 / 930)',
  sent: 'göndərildi',
  failed: 'göndərilmədi',
};

/**
 * Nöqtənin vaxtı çatıb (update_due), server onu "Buraxıldı" saymazdan əvvəl telefonu oyadır: my-config yenilənir, izləmə aktivdirsə nöqtə
 * dərhal göndərilir və interval yenidən başlayır, deyilsə növbəti iş saatına oyanma planlaşdırılır. Xəta atmır.
 */
export const handleWakeUp = async (): Promise<void> => {
  const result = await sendNow().catch((): SendNowResult => 'failed');
  setPushStatus({ lastPush: `Oyanma: ${RESULT_LABELS[result]} (${new Date().toLocaleTimeString('az-AZ')})` });
};
