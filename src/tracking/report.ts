import { isLocationRejected, isNoActiveGroupError } from '@/api/errors';
import { LocationStatus, locationService, type LocationStatusValue } from '@/api/locations';

import { hideLocationNotice } from './gpsNotice';
import { scheduleGpsCheck } from './gpsWatch';
import { evaluate, hasMissedGap, isDue, serverNowMs } from './schedule';
import { loadState, saveState } from './state';

let sending = false;

/**
 * 'sent': nöqtə serverə çatdı; 'rejected': server 917 / 930 qaytardı; null: heç nə göndərilmədi (vaxtı çatmayıb, şəbəkə yoxdur).
 * null deyilsə çağıran my-config-i yeniləyir (refreshTracking): interval dəyişibsə növbəti nöqtə artıq yenisi ilə gedir.
 */
export type SubmitResult = 'sent' | 'rejected' | null;

/**
 * Server nöqtəni 930 (iş saatı xaricində) və ya 917 (aktiv qrup yoxdur) ilə rədd edibsə göndəriş dərhal bağlanır,
 * təzə my-config gələnə qədər açılmır.
 * lastSentMs yenilənir ki, my-config hələ "göndər" desə belə növbəti cəhd bir intervaldan tez olmasın.
 * @returns xəta 917 / 930-dursa true
 */
export const markRejected = async (error: unknown): Promise<boolean> => {
  if (!isLocationRejected(error)) return false;
  const state = await loadState();
  if (!state) return true;
  const now = serverNowMs(state);
  await saveState(
    isNoActiveGroupError(error)
      ? { ...state, toMs: now, lastSentMs: now }
      : { ...state, offShift: true, nextShiftMs: null, recheckMs: null, lastSentMs: now },
  );
  return true;
};

/**
 * Bir nöqtəni göndərir. Interval keçməyibsə heç nə etmir (arxa fon tapşırığı tez-tez çağırıla bilər).
 * Nöqtə 2 interval və daha çox gecikibsə, əvvəlcə bir "Buraxıldı" (Missed) göndərilir.
 * Şəbəkə xətasında lastSent dəyişmir: növbəti yenilənmədə yenidən cəhd olunur.
 * @param force interval gözlənilmədən yalnız bu nöqtə göndərilir ("Buraxıldı" göndərilmir)
 */
export const submitPoint = async (
  status: LocationStatusValue,
  coords?: { latitude: number; longitude: number },
  force = false,
): Promise<SubmitResult> => {
  if (sending) return null;
  sending = true;
  try {
    const state = await loadState();
    // Nöqtə alınarkən iş saatı bitmiş ola bilər
    if (!state || evaluate(state).phase !== 'active') return null;
    if (!force && !isDue(state)) return null;
    if (status === LocationStatus.Received) await hideLocationNotice();

    if (!force && status === LocationStatus.Received && hasMissedGap(state)) {
      try {
        await locationService.post({ status: LocationStatus.Missed, latitude: 0, longitude: 0 });
      } catch (e) {
        if (isLocationRejected(e)) throw e;
        // ignore: əsas nöqtə yenə göndərilir
      }
    }

    await locationService.post({
      status,
      latitude: coords?.latitude ?? 0,
      longitude: coords?.longitude ?? 0,
    });
    // Göndəriş gedərkən my-config yenilənmiş və ya çıxış edilmiş ola bilər: köhnə vəziyyət geri yazılmır
    const latest = await loadState();
    if (!latest) return null;
    const sent = { ...latest, lastSentMs: serverNowMs(latest) };
    await saveState(sent);
    // Növbəti nöqtə vaxtında gəlməsə (GPS söndürülübsə) native alarm yoxlayacaq
    if (evaluate(sent).phase === 'active') await scheduleGpsCheck(sent, status === LocationStatus.Received);
    return 'sent';
  } catch (e) {
    // Digər xətalarda lastSent dəyişmir, növbəti yenilənmədə yenidən cəhd olunur
    return (await markRejected(e)) ? 'rejected' : null;
  } finally {
    sending = false;
  }
};
