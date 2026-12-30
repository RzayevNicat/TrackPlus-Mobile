import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLogoutMutation } from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { confirmAction } from '@/components/ui';
import { useTheme, useThemedStyles } from '@/theme/useTheme';
import { loadBatterySkipped, saveBatterySkipped } from '@/permissions/batterySkip';
import { clearLocationSkipped, loadLocationSkipped, saveLocationSkipped } from '@/permissions/locationSkip';
import { PermissionContext, type PermissionContextValue } from '@/permissions/permissionContext';
import {
  STEPS,
  STEP_TITLES,
  checkPermissions,
  locationGranted,
  openAppSettings,
  openDisableSettings,
  requestStep,
  type PermissionStatus,
  type PermissionStep,
} from '@/permissions/permissions';
import type { Theme } from '@/theme/colors';
import { useTrackingPhase } from '@/tracking/trackingPhase';

const TEXTS: Record<PermissionStep, { description: string; action: string }> = {
  gps: {
    description: 'Telefonda lokasiya açıq olmalıdır.',
    action: 'GPS-i aç',
  },
  foreground: {
    description:
      'TrackPlus iş vaxtı lokasiyanızı toplayır və şirkətinizə göndərir. Lokasiyanızı yalnız şirkətinizin səlahiyyətli rəhbərləri görür.',
    action: 'İcazə ver',
  },
  background: {
    // Google Play tələbi: nə toplanır, niyə, kim görür. play-store/background-location.md, bölmə 4 ilə eyni qalmalıdır
    description: `TrackPlus iş vaxtı lokasiyanızın izlənməsi üçün, tətbiq bağlı olanda və ya istifadə edilməyəndə belə, lokasiya məlumatınızı toplayır və şirkətinizə göndərir. Lokasiyanızı yalnız şirkətinizin səlahiyyətli rəhbərləri görür. İzləmə qrupunuzun dövrü və iş saatları bitəndə dayanır. Davam etmək üçün ${
      Platform.OS === 'ios' ? '"Həmişə" (Always)' : '"Həmişə icazə ver"'
    } seçin.`,
    action: 'Həmişə icazə ver',
  },
  battery: {
    description:
      'Tətbiq arxa fonda dayanmasın deyə batareya rejimini "Unrestricted" (Məhdudiyyətsiz) etmək məsləhətdir. Bu addım könüllüdür.',
    action: 'Məhdudiyyəti götür',
  },
  notifications: {
    description: 'Vacib bildirişləri ala bilməyiniz üçün lazımdır.',
    action: 'İcazə ver',
  },
};

// User rolu üçün: icazələr verilməyincə tətbiqə daxil olmağa imkan vermir.
// Lokasiyadan "İndi yox" ilə imtina etmək olar: tətbiq açılır, izləmə işləmir, qruplar ekranında xəbərdarlıq qalır.
// Batareya könüllüdür: "İndi yox" seçiləndən sonra bir daha soruşulmur, profildən açmaq olur.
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
  const userId = useAuth().user?.id ?? '';
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [status, setStatus] = useState<PermissionStatus | null>(null);
  /** Yaddaşdan oxunana qədər null */
  const [batterySkipped, setBatterySkipped] = useState<boolean | null>(null);
  const [locationSkipped, setLocationSkipped] = useState<boolean | null>(null);
  /** İmtina edən istifadəçi icazəni özü vermək istəyir: ekran iş saatından kənarda da açılır */
  const [askingLocation, setAskingLocation] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const phase = useTrackingPhase();
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), PHASE_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  const refresh = useCallback(async () => {
    const next = await checkPermissions();
    setStatus(next);
    if (locationGranted(next)) {
      setLocationSkipped(false);
      setAskingLocation(false);
      void clearLocationSkipped();
    }
  }, []);

  useEffect(() => {
    void loadBatterySkipped().then(setBatterySkipped);
  }, []);

  useEffect(() => {
    void loadLocationSkipped(userId).then(setLocationSkipped);
  }, [userId]);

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

  const run = useCallback(
    async (step: PermissionStep, action: () => Promise<void>) => {
      busyRef.current = true;
      setBusy(true);
      try {
        await action();
      } catch (e) {
        console.warn('Permission request failed', step, e);
      } finally {
        busyRef.current = false;
        setBusy(false);
        await refresh();
      }
    },
    [refresh],
  );

  const permissions = useMemo<PermissionContextValue>(
    () => ({
      status,
      busy,
      askLocation: () => setAskingLocation(true),
      request: (step) => run(step, () => requestStep(step, status)),
      openDisable: (step) => run(step, () => openDisableSettings(step)),
    }),
    [status, busy, run],
  );

  const skipBattery = () => {
    setBatterySkipped(true);
    void saveBatterySkipped();
  };

  const skipLocation = () =>
    confirmAction(
      'Lokasiyasız davam edilsin?',
      status?.foreground.granted
        ? 'Tətbiq bağlı olanda lokasiyanız göndərilməyəcək və rəhbəriniz yerinizi görməyəcək. İcazəni sonra profildən verə bilərsiniz.'
        : 'Lokasiya izləmə işləməyəcək və rəhbəriniz yerinizi görməyəcək. İcazəni sonra profildən verə bilərsiniz.',
      () => {
        setLocationSkipped(true);
        setAskingLocation(false);
        void saveLocationSkipped(userId);
      },
      { cancel: 'Geri', confirm: 'Davam et', destructive: false },
    );

  const canTrack = !!status && STEPS.every((key) => key === 'gps' || key === 'battery' || status[key].granted);
  // İzləmə həmişə eyni yerdədir ki, ekran dəyişəndə yenidən başlamasın
  const withTracking = (screen: ReactNode) => (
    <>
      {tracking?.(canTrack)}
      {screen}
    </>
  );

  const locationMissing = !!status && !locationGranted(status);
  const asking = askingLocation && locationMissing;
  const locationDeclined = locationSkipped === true && locationMissing && !asking;
  // Lokasiyadan imtina edilibsə GPS və batareya da lazım deyil
  const isDone = (s: PermissionStatus, key: PermissionStep) =>
    s[key].granted || (key === 'battery' && batterySkipped === true) || (locationDeclined && key !== 'notifications');
  // Arxa fon icazəsi yalnız ön plan icazəsindən sonra soruşula bilər.
  const nextStep = status ? STEPS.find((key) => !isDone(status, key)) : undefined;

  if ((phase === 'offShift' && !asking) || (status && !nextStep)) {
    return withTracking(<PermissionContext value={permissions}>{children}</PermissionContext>);
  }

  if (!status || batterySkipped === null || locationSkipped === null || (phase === null && !waited)) {
    return withTracking(
      <View style={styles.center}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>,
    );
  }

  return withTracking(
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>İcazələr lazımdır</Text>
        <Text style={styles.subtitle}>Lokasiya izləmənin və bildirişlərin işləməsi üçün aşağıdakılar açıq olmalıdır.</Text>

        {STEPS.map((key) => {
          const item = status[key];
          const isNext = key === nextStep;
          const optional = key === 'battery' && !item.granted;
          const declined = locationDeclined && !item.granted && key !== 'notifications';
          // GPS sönülüdürsə, amma icazələr verilibsə, imtina ediləsi heç nə yoxdur
          const canDecline = locationMissing && key !== 'battery' && key !== 'notifications';
          const needsSettings = key !== 'gps' && !item.granted && !item.canAskAgain;
          return (
            <View key={key} style={[styles.card, item.granted && styles.cardDone]}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{STEP_TITLES[key]}</Text>
                <Text style={item.skipped || declined || optional ? styles.skipped : item.granted ? styles.ok : styles.missing}>
                  {item.skipped || declined ? 'Keçildi' : item.granted ? 'Verilib' : optional ? 'Könüllü' : 'Verilməyib'}
                </Text>
              </View>
              <Text style={styles.cardText}>
                {item.skipped ? 'Expo Go-da yoxlanmır. Development build-də istənəcək.' : TEXTS[key].description}
              </Text>
              {!item.granted && isNext && (
                <Pressable
                  style={[styles.button, busy && styles.buttonDisabled]}
                  disabled={busy}
                  onPress={() => void permissions.request(key)}
                >
                  <Text style={styles.buttonText}>{needsSettings ? 'Ayarları aç' : TEXTS[key].action}</Text>
                </Pressable>
              )}
              {(optional || canDecline) && isNext && (
                <Pressable style={styles.linkButton} disabled={busy} onPress={optional ? skipBattery : skipLocation}>
                  <Text style={styles.linkText}>İndi yox</Text>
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
