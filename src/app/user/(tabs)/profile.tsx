import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLogoutMutation } from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { SettingsRow, SettingsSection } from '@/components/SettingsRow';
import { Button, confirmAction, useToast } from '@/components/ui';
import { SHOW_PUSH_STATUS, usePushStatus } from '@/push/pushStatus';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

export default function ProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const logout = useLogoutMutation();
  const push = usePushStatus();

  const displayName = user?.name || user?.email?.split('@')[0] || 'İstifadəçi';
  const initial = displayName.trim().charAt(0).toUpperCase();

  const doLogout = async () => {
    try {
      await logout.mutateAsync();
      toast.info('Hesabdan çıxıldı');
    } catch {
      // xəta mərkəzi toast ilə göstərilir (queryClient.ts)
    }
  };

  const confirmLogout = () =>
    confirmAction('Çıxış', 'Hesabdan çıxmaq istədiyinizə əminsiniz?', () => void doLogout(), {
      cancel: 'Ləğv et',
      confirm: 'Çıx',
    });

  const rows = [
    { icon: 'person-outline' as const, label: 'Ad', value: user?.name || '—' },
    { icon: 'mail-outline' as const, label: 'Email', value: user?.email || '—' },
    {
      icon: 'shield-checkmark-outline' as const,
      label: 'SIMA',
      value: user?.simaVerified ? 'Təsdiqlənib' : 'Təsdiqlənməyib',
    },
  ];

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: theme.title }]}>Profil</Text>

        <View style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: theme.brandSoft, borderColor: theme.accent }]}>
            <Text style={[styles.initial, { color: theme.title }]}>{initial}</Text>
          </View>
          <Text style={[styles.name, { color: theme.text }]}>{displayName}</Text>
          {!!user?.email && <Text style={[styles.email, { color: theme.textMuted }]}>{user.email}</Text>}
        </View>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {rows.map((r, i) => (
            <View key={r.label} style={[styles.infoRow, i > 0 && { borderTopWidth: 1, borderColor: theme.border }]}>
              <Ionicons name={r.icon} size={20} color={theme.accent} />
              <Text style={[styles.infoLabel, { color: theme.textMuted }]}>{r.label}</Text>
              <Text style={[styles.infoValue, { color: theme.text }]} numberOfLines={1}>
                {r.value}
              </Text>
            </View>
          ))}
        </View>

        <SettingsSection>
          <SettingsRow icon="settings-outline" label="Ayarlar" onPress={() => router.push('/settings')} />
        </SettingsSection>

        {SHOW_PUSH_STATUS && (
          <View style={[styles.card, styles.diagnostics, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.diagTitle, { color: theme.text }]}>Push vəziyyəti (yalnız test build)</Text>
            {[
              ['Firebase', push.firebase],
              ['Bildiriş icazəsi', push.permission],
              ['FCM token', push.token],
              ['Serverə göndərilmə', push.server],
              ['Son push (tətbiq açıq ikən)', push.lastPush],
            ].map(([label, value]) => (
              <Text key={label} style={[styles.diagText, { color: theme.textMuted }]}>
                {label}: <Text style={{ color: theme.text }}>{value}</Text>
              </Text>
            ))}
          </View>
        )}

        <View style={styles.actions}>
          <Button title="Şifrəni dəyiş" variant="secondary" onPress={() => router.push('/change-password')} />
          <Button title="Çıxış" variant="danger" onPress={confirmLogout} loading={logout.isPending} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.xl },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.4 },
  identity: { alignItems: 'center', gap: spacing.xs },
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 36, fontWeight: '800' },
  name: { fontSize: 20, fontWeight: '800', marginTop: spacing.sm },
  email: { fontSize: 14 },
  card: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  infoLabel: { fontSize: 14, width: 64 },
  infoValue: { flex: 1, fontSize: 15, fontWeight: '600', textAlign: 'right' },
  diagnostics: { padding: spacing.lg, gap: spacing.xs },
  diagTitle: { fontSize: 15, fontWeight: '700' },
  diagText: { fontSize: 13 },
  actions: { gap: spacing.md },
});
