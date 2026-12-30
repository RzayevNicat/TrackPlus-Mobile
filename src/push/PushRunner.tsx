import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { deviceService } from '@/api/device';
import { ApiError } from '@/api/errors';
import { useToast } from '@/components/ui';
import { ensureNotificationChannel } from '@/permissions/permissions';

import { getFcmToken, getInitialPush, onFcmTokenRefresh, onForegroundPush, onPushOpened } from './push';
import { setPushStatus } from './pushStatus';

/**
 * Giriş edildikdən sonra (SIMA təsdiqindən sonra) push-u idarə edir:
 *  1. FCM token alınıb backend-ə göndərilir (hər açılışda və token yenilənəndə).
 *  2. Tətbiq açıq ikən push gəlsə toast göstərilir.
 *  3. Bildirişə toxunub açanda (arxa planda və ya bağlı ikən) ana səhifəyə keçilir.
 * Heç nə render etmir. Token heç yerdə log olunmur.
 */
export default function PushRunner() {
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    let registered = false;
    let busy = false;
    const time = () => new Date().toLocaleTimeString('az-AZ');
    const send = async (token: string) => {
      try {
        await deviceService.registerToken(token);
        registered = true;
        setPushStatus({ server: `Göndərildi (${time()})` });
      } catch (e) {
        // tətbiq ön plana qayıdanda yenidən cəhd olunacaq
        registered = false;
        const reason = e instanceof ApiError ? (e.status ?? e.code) : 'naməlum';
        setPushStatus({ server: `Xəta: ${reason} (${time()})` });
      }
    };
    const register = async () => {
      if (registered || busy) return;
      busy = true;
      try {
        const token = await getFcmToken();
        if (token) await send(token);
      } finally {
        busy = false;
      }
    };
    void ensureNotificationChannel().catch(() => {});
    void register();
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active') void register();
    });
    const offRefresh = onFcmTokenRefresh((token) => void send(token));
    const offForeground = onForegroundPush((p) => {
      setPushStatus({ lastPush: time() });
      toast.info(p.body ?? p.title ?? 'Yeni bildiriş');
    });
    const open = () => router.navigate('/');
    const offOpened = onPushOpened(open);
    void getInitialPush().then((p) => {
      if (p) open();
    });
    return () => {
      appState.remove();
      offRefresh();
      offForeground();
      offOpened();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
