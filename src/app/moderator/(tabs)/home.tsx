import { useRouter, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  useActiveGroupCountQuery,
  useCurrentLocationsQuery,
  useEmployeesQuery,
  useUnseenCountQuery,
} from '@/api/manager/queries';
import { useAuth } from '@/auth/AuthContext';
import { AppMap } from '@/components/manager/AppMap';
import { IconButton, TabHeader, usePullRefresh } from '@/components/manager/common';
import { toMapPoints } from '@/components/manager/locations';
import { BrandMark } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

/** Ana səhifə: say kartları və işçilərin son lokasiyası (hər biri öz permission-u ilə) */
export default function ManagerHome() {
  const theme = useTheme();
  const router = useRouter();
  const { user, hasPermission } = useAuth();
  const canEmployees = hasPermission('view_employee');
  const canGroups = hasPermission('manage_tracking_groups');
  const canLocations = hasPermission('view_locations');
  const canAlerts = hasPermission('view_missed_updates');

  const employees = useEmployeesQuery(canEmployees);
  const groupCount = useActiveGroupCountQuery(canGroups);
  const locations = useCurrentLocationsQuery(undefined, { enabled: canLocations });
  const unseen = useUnseenCountQuery(canAlerts);

  const refreshControl = usePullRefresh(() =>
    Promise.all([
      canEmployees && employees.refetch(),
      canGroups && groupCount.refetch(),
      canLocations && locations.refetch(),
      canAlerts && unseen.refetch(),
    ]),
  );

  const cards: { show: boolean; title: string; value?: number; href: Href }[] = [
    {
      show: canEmployees,
      title: 'Aktiv işçi',
      value: employees.data?.filter((u) => u.isActive).length,
      href: '/moderator/employees',
    },
    { show: canGroups, title: 'Aktiv qrup', value: groupCount.data, href: '/moderator/groups' },
    {
      show: canLocations,
      title: 'İzlənən işçi',
      value: locations.data?.filter((l) => l.intervalMinutes != null).length,
      href: '/moderator/tracking',
    },
    { show: canAlerts, title: 'Yeni bildiriş', value: unseen.data, href: '/moderator/alerts' },
  ];

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <TabHeader
        title={user?.companyName || 'Ana səhifə'}
        left={<BrandMark size={36} />}
        right={
          canAlerts && (
            <IconButton
              icon="notifications-outline"
              label="Bildirişlər"
              badge={unseen.data}
              onPress={() => router.push('/moderator/alerts')}
            />
          )
        }
      />
      <ScrollView contentContainerStyle={styles.content} refreshControl={refreshControl}>
        <View style={styles.cards}>
          {cards
            .filter((c) => c.show)
            .map((c) => (
              <Pressable
                key={c.title}
                onPress={() => router.navigate(c.href)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Text style={[styles.value, { color: theme.title }]}>{c.value ?? '—'}</Text>
                <Text style={[styles.label, { color: theme.textMuted }]}>{c.title}</Text>
              </Pressable>
            ))}
        </View>
        {canLocations && (
          <>
            <Text style={[styles.section, { color: theme.text }]}>İşçilərin son lokasiyası</Text>
            <AppMap points={toMapPoints(locations.data)} height={320} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.xl },
  card: { flexGrow: 1, flexBasis: '40%', borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: 2 },
  value: { fontSize: 28, fontWeight: '800' },
  label: { fontSize: 13.5 },
  section: { fontSize: 17, fontWeight: '700', marginBottom: spacing.md },
});
