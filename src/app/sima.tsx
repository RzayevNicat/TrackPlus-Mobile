import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Image, Linking, StyleSheet, Text, View } from 'react-native';

import { ApiError, getErrorMessage } from '@/api/errors';
import { useSimaQrQuery, useSimaVerifyMutation } from '@/api/queries';
import { SIMA_ALREADY_VERIFIED_CODE, SIMA_QR_EXPIRE_SECONDS, SIMA_VERIFY_INTERVAL_SECONDS } from '@/api/sima';
import type { AuthTokens } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { AuthScreen, Button, useToast } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * Token-də `sima_verified` false olanda göstərilir.
 * QR ekranda görünür; istifadəçi istəsə düymə ilə SIMA tətbiqini açır (avtomatik açılmır).
 * Təsdiq 5 saniyədən bir yoxlanır; təsdiqlənəndə token yenilənir və adi səhifəyə keçilir.
 */
export default function SimaScreen() {
  const colors = useTheme();
  const toast = useToast();
  const { user, refreshSession, signInWithTokens, logout } = useAuth();
  const userId = user?.id ?? '';

  const qrQuery = useSimaQrQuery(userId);
  const verify = useSimaVerifyMutation(userId);
  const [finishing, setFinishing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const doneRef = useRef(false);
  const inflightRef = useRef(false);

  // 902 ("artıq təsdiqlənib") xəta yox, uğur sayılır
  const alreadyVerified =
    qrQuery.error instanceof ApiError && qrQuery.error.is(SIMA_ALREADY_VERIFIED_CODE) ? qrQuery.error : null;
  const qr = qrQuery.isError ? null : (qrQuery.data ?? null);
  const loading = qrQuery.isFetching;
  const error = !userId
    ? 'İstifadəçi id-si token-də tapılmadı'
    : qrQuery.isError && !alreadyVerified
      ? getErrorMessage(qrQuery.error)
      : null;

  // Geri sayım QR-ın alındığı andan hesablanır (yenilənəndə avtomatik 120-dən başlayır)
  const elapsed = qr ? Math.floor((now - qrQuery.dataUpdatedAt) / 1000) : 0;
  const timeLeft = Math.max(SIMA_QR_EXPIRE_SECONDS - elapsed, 0);
  const expired = !!qr && timeLeft <= 0;

  /**
   * Təsdiqləndi: cavabdakı tokenlərlə birbaşa giriş (token yoxdursa refresh).
   * Yeni token-də də false gələrsə portaldakı kimi yenidən login.
   */
  const finish = useCallback(
    async (message?: string, tokens?: AuthTokens | null) => {
      if (doneRef.current) return;
      doneRef.current = true;
      setFinishing(true);
      toast.success(message || 'SIMA ilə təsdiqləndi');
      try {
        let next = tokens ? await signInWithTokens(tokens) : await refreshSession();
        // Backend claim-i bir az gec yeniləyə bilər: yeni tokenlə bir neçə dəfə yenidən cəhd edirik
        for (let i = 0; i < 3 && !next.simaVerified; i += 1) {
          await new Promise<void>((resolve) => setTimeout(resolve, 1500));
          next = await refreshSession();
        }
        if (!next.simaVerified) {
          await logout();
          toast.info('Təsdiq tamamlandı. Zəhmət olmasa yenidən daxil olun');
        }
        // simaVerified true: Stack.Protected bu ekranı bağlayır və adi səhifəyə yönləndirir
      } catch (e) {
        await logout();
        toast.info(getErrorMessage(e, 'Təsdiq tamamlandı. Zəhmət olmasa yenidən daxil olun'));
      }
    },
    [refreshSession, signInWithTokens, logout, toast],
  );

  useEffect(() => {
    if (alreadyVerified) finish(alreadyVerified.message);
  }, [alreadyVerified, finish]);

  const { mutateAsync: verifyUser, isPending: verifying } = verify;
  const checkStatus = useCallback(async () => {
    if (!userId || doneRef.current || verifying) return;
    // Android: AppState 'active' və 5 saniyəlik interval eyni anda işə düşəndə iki sorğu getməsin
    if (inflightRef.current) return;
    inflightRef.current = true;
    try {
      const { message, tokens } = await verifyUser();
      await finish(message, tokens);
    } catch {
      // hələ təsdiqlənməyib: növbəti yoxlamada yenidən cəhd olunur
    } finally {
      inflightRef.current = false;
    }
  }, [userId, verifying, verifyUser, finish]);

  const active = !!qr && !expired && !finishing;

  // Geri sayım
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);

  // 5 saniyədən bir təsdiq yoxlaması
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(checkStatus, SIMA_VERIFY_INTERVAL_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [active, checkStatus]);

  // SIMA tətbiqindən qayıdanda dərhal yoxla
  useEffect(() => {
    if (!active) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') checkStatus();
    });
    return () => sub.remove();
  }, [active, checkStatus]);

  const reloadQr = () => {
    setNow(Date.now());
    qrQuery.refetch();
  };

  const openSima = async () => {
    if (!qr?.contractUrl) return;
    try {
      await Linking.openURL(qr.contractUrl);
    } catch {
      toast.error('SIMA tətbiqi açılmadı. Tətbiqin quraşdırıldığını yoxlayın');
    }
  };

  return (
    <AuthScreen>
      <View style={styles.header}>
        <View style={[styles.iconCircle, { borderColor: colors.accent }]}>
          <Ionicons name="finger-print-outline" size={32} color={colors.title} />
        </View>
        <Text style={[styles.title, { color: colors.title }]}>SIMA ilə təsdiq</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Davam etmək üçün şəxsiyyətinizi SIMA ilə təsdiqləyin. QR kodu SIMA tətbiqi ilə oxudun və ya aşağıdakı düymə
          ilə tətbiqi açın.
        </Text>
      </View>

      <View style={[styles.qrBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {loading || finishing ? (
          <ActivityIndicator size="large" color={colors.accent} />
        ) : error ? (
          <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>
        ) : qr ? (
          <>
            <Image
              source={{ uri: `data:image/png;base64,${qr.contractQrBase64}` }}
              style={[styles.qr, expired && styles.qrExpired]}
              blurRadius={expired ? 12 : 0}
              resizeMode="contain"
              accessibilityLabel="SIMA QR kodu"
            />
            <Text style={[styles.timer, { color: expired ? colors.danger : colors.textMuted }]}>
              {expired ? 'QR kodun vaxtı bitdi' : `Qalan vaxt: ${formatTime(timeLeft)}`}
            </Text>
          </>
        ) : null}
      </View>

      <View style={styles.actions}>
        {error || expired ? (
          <Button title="QR kodu yenilə" onPress={reloadQr} loading={loading} disabled={!userId} />
        ) : (
          <Button title="SIMA tətbiqində aç" onPress={openSima} disabled={!qr?.contractUrl || loading || finishing} />
        )}
        <Button title="Çıxış" variant="ghost" onPress={logout} disabled={finishing} />
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', marginBottom: spacing.xl },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4, textAlign: 'center' },
  subtitle: { fontSize: 14.5, lineHeight: 20, textAlign: 'center', marginTop: spacing.sm },
  qrBox: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 280,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  qr: { width: 220, height: 220, backgroundColor: '#FFFFFF', borderRadius: radius.sm },
  qrExpired: { opacity: 0.35 },
  timer: { fontSize: 14, fontWeight: '600', marginTop: spacing.md },
  error: { fontSize: 14.5, textAlign: 'center' },
  actions: { gap: spacing.md, marginTop: spacing.xl },
});
