import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLogoutMutation } from '@/api/queries';
import { useTheme, useThemedStyles } from '@/theme/useTheme';
import {
  STEPS,
  allGranted,
  checkPermissions,
  openAppSettings,
  requestStep,
  type PermissionStatus,
  type PermissionStep,
} from '@/permissions/permissions';
import type { Theme } from '@/theme/colors';
import { useTrackingPhase } from '@/tracking/trackingPhase';

const TEXTS: Record<PermissionStep, { title: string; description: string; action: string }> = {
  gps: {
    title: 'GPS (lokasiya xidməti)',
    description: 'Telefonda lokasiya açıq olmalıdır.',
    action: 'GPS-i aç',
  },
  foreground: {
    title: 'Lokasiya icazəsi',
    description: 'Tətbiq lokasiyanızı görə bilməlidir.',
    action: 'İcazə ver',
  },
  background: {
    title: 'Arxa fonda lokasiya',
    description:
      Platform.OS === 'ios'
        ? 'Tətbiq bağlı olanda da işləməsi üçün "Həmişə" (Always) seçin.'
        : 'Tətbiq bağlı olanda da işləməsi üçün "Həmişə icazə ver" seçin.',
    action: 'Həmişə icazə ver',
  },
  battery: {
    title: 'Batareya məhdudiyyəti',
    description:
      'Tətbiq arxa fonda dayanmasın deyə batareya rejimi "Unrestricted" (Məhdudiyyətsiz) olmalıdır.',
    action: 'Məhdudiyyəti götür',
  },
  notifications: {
    title: 'Bildirişlər',
    description: 'Vacib bildirişləri ala bilməyiniz üçün lazımdır.',
    action: 'İcazə ver',
  },
};

// User rolu üçün: bütün icazələr verilməyincə tətbiqə daxil olmağa imkan vermir.
// İş saatı xaricində heç nə tələb olunmur: lokasiya götürülmür.
// Tətbiq hər dəfə ön plana qayıdanda icazələr yenidən yoxlanır.
/** Tətbiq açıq ikən GPS bildiriş panelindən söndürülə bilər: AppState dəyişmir, ona görə tez-tez yoxlanır */
const RECHECK_MS = 3_000;
/** İş saatı xaricində olduğumuz bilinənə qədər icazə ekranı göstərilmir, amma my-config bundan çox gözlənilmir */
const PHASE_WAIT_MS = 4_000;

interface Props {
  children: ReactNode;
  /** Görünməyən izləmə: həmişə işləyir (GPS sönülü olanda da status 1 getsin). ready: lokasiya icazələri verilib */
  tracking?: (ready: boolean) => ReactNode;
}

export default function PermissionGate({ children, tracking }: Props) {
  const logout = useLogoutMutation();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [status, setStatus] = useState<PermissionStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const phase = useTrackingPhase();
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), PHASE_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  const refresh = useCallback(async () => {
    setStatus(await checkPermissions());
  }, []);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      // İcazə pəncərəsi açılanda da AppState dəyişir, ona görə sorğu zamanı yoxlamırıq.
      if (state === 'active' && !busyRef.current) {
        refresh();
        // Ayarlardan qayıdanda Android icazə vəziyyətini bir az gec yeniləyə bilər: bir də yoxlanır
        setTimeout(() => {
          if (!busyRef.current) refresh();
        }, 1200);
      }
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && !busyRef.current) void refresh();
    }, RECHECK_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [refresh]);

  const onRequest = async (step: PermissionStep) => {
    busyRef.current = true;
    setBusy(true);
    try {
      await requestStep(step, status);
    } catch (e) {
      console.warn('Permission request failed', step, e);
    } finally {
      busyRef.current = false;
      setBusy(false);
      await refresh();
    }
  };

  const canTrack = !!status && STEPS.every((key) => key === 'gps' || key === 'battery' || status[key].granted);
  // İzləmə həmişə eyni yerdədir ki, ekran dəyişəndə yenidən başlamasın
  const withTracking = (screen: ReactNode) => (
    <>
      {tracking?.(canTrack)}
      {screen}
    </>
  );

  if (phase === 'offShift' || allGranted(status)) return withTracking(children);

  if (!status || (phase === null && !waited)) {
    return withTracking(
      <View style={styles.center}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>,
    );
  }

  // Arxa fon icazəsi yalnız ön plan icazəsindən sonra soruşula bilər.
  const nextStep = STEPS.find((key) => !status[key].granted);

  return withTracking(
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>İcazələr lazımdır</Text>
        <Text style={styles.subtitle}>Tətbiqdən istifadə etmək üçün aşağıdakıların hamısı açıq olmalıdır.</Text>

        {STEPS.map((key) => {
          const item = status[key];
          const isNext = key === nextStep;
          const needsSettings = key !== 'gps' && !item.granted && !item.canAskAgain;
          return (
            <View key={key} style={[styles.card, item.granted && styles.cardDone]}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{TEXTS[key].title}</Text>
                <Text style={item.skipped ? styles.skipped : item.granted ? styles.ok : styles.missing}>
                  {item.skipped ? 'Keçildi' : item.granted ? 'Verilib' : 'Verilməyib'}
                </Text>
              </View>
              <Text style={styles.cardText}>
                {item.skipped ? 'Expo Go-da yoxlanmır. Development build-də istənəcək.' : TEXTS[key].description}
              </Text>
              {!item.granted && isNext && (
                <Pressable
                  style={[styles.button, busy && styles.buttonDisabled]}
                  disabled={busy}
                  onPress={() => onRequest(key)}
                >
                  <Text style={styles.buttonText}>{needsSettings ? 'Ayarları aç' : TEXTS[key].action}</Text>
                </Pressable>
              )}
            </View>
          );
        })}

        <Pressable style={styles.linkButton} onPress={openAppSettings}>
          <Text style={styles.linkText}>Tətbiq ayarlarını aç</Text>
        </Pressable>
        <Pressable style={styles.linkButton} onPress={() => logout.mutate()} disabled={logout.isPending}>
          <Text style={styles.linkText}>Çıxış</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>,
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.background },
    safe: { flex: 1, backgroundColor: t.background },
    container: { padding: 20, gap: 12 },
    title: { fontSize: 24, fontWeight: '700', color: t.title },
    subtitle: { fontSize: 15, color: t.textMuted, marginBottom: 8 },
    card: { backgroundColor: t.surface, borderRadius: 12, padding: 16, gap: 6, borderWidth: 1, borderColor: t.border },
    cardDone: { borderColor: t.accent, backgroundColor: t.brandSoft },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardTitle: { fontSize: 16, fontWeight: '600', color: t.text, flexShrink: 1 },
    cardText: { fontSize: 14, color: t.textMuted },
    ok: { color: t.status.success, fontWeight: '600' },
    missing: { color: t.status.error, fontWeight: '600' },
    skipped: { color: t.status.warning, fontWeight: '600' },
    button: { marginTop: 8, backgroundColor: t.primary, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
    buttonDisabled: { opacity: 0.6 },
    buttonText: { color: t.onPrimary, fontSize: 15, fontWeight: '600' },
    linkButton: { paddingVertical: 10, alignItems: 'center' },
    linkText: { color: t.isDark ? t.accent : t.primary, fontSize: 15 },
  });
