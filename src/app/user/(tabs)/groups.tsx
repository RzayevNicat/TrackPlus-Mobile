import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/api/errors';
import { useMyGroupsQuery } from '@/api/groupQueries';
import type { GroupListItem } from '@/api/questions';
import { ActiveGroupCard } from '@/components/groups/ActiveGroupCard';
import { InactiveGroupsTable } from '@/components/groups/InactiveGroupsTable';
import { LocationOffBanner } from '@/components/LocationOffBanner';
import { BrandMark, Button } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { useNextShiftMs, useTrackingPhase } from '@/tracking/trackingPhase';
import { formatNextStart } from '@/utils/shift';

type Tab = 'active' | 'inactive';

const ACTIVE_PAGE_SIZE = 10;
const INACTIVE_PAGE_SIZE = 10;

export default function GroupsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const offShift = useTrackingPhase() === 'offShift';
  const nextShiftMs = useNextShiftMs();
  const [tab, setTab] = useState<Tab>('active');
  const [inactivePage, setInactivePage] = useState(1);

  const isActive = tab === 'active';
  const page = isActive ? 1 : inactivePage;
  const pageSize = isActive ? ACTIVE_PAGE_SIZE : INACTIVE_PAGE_SIZE;
  const query = useMyGroupsQuery({ isActive, page, pageSize });

  const data = query.data;
  const groups = data?.items ?? [];
  const totalPages = data?.totalPages;
  const canPrev = page > 1;
  const canNext = !!data?.hasNext;

  const openGroup = (g: GroupListItem) =>
    router.push({ pathname: '/user/group/[groupId]', params: { groupId: g.groupId } });

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.title }]}>Qruplar</Text>
          <BrandMark size={36} />
        </View>
        <View style={[styles.segment, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}>
          {(['active', 'inactive'] as const).map((t) => {
            const selected = tab === t;
            return (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                style={[styles.segmentItem, selected && { backgroundColor: theme.primary }]}
              >
                <Text style={[styles.segmentText, { color: selected ? theme.onPrimary : theme.textMuted }]}>
                  {t === 'active' ? 'Aktiv' : 'Digər'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <LocationOffBanner />
        {offShift && (
          <Text style={[styles.offShift, { color: theme.textMuted }]}>
            İş saatından kənardasınız{nextShiftMs !== null ? `, növbəti: ${formatNextStart(nextShiftMs)}` : ''}
          </Text>
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching && !query.isPlaceholderData}
            onRefresh={() => {
              void query.refetch();
            }}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {query.isPending ? (
          <ActivityIndicator size="large" color={theme.accent} style={styles.center} />
        ) : query.isError && !data ? (
          <View style={styles.center}>
            <Text style={[styles.message, { color: theme.danger }]}>{getErrorMessage(query.error)}</Text>
            <Button title="Yenidən cəhd et" onPress={() => query.refetch()} />
          </View>
        ) : groups.length === 0 ? (
          <Text style={[styles.message, styles.center, { color: theme.textMuted }]}>
            {isActive ? 'Hazırda aktiv qrup yoxdur' : 'Başqa qrup yoxdur'}
          </Text>
        ) : isActive ? (
          <View style={styles.list}>
            {groups.map((g) => (
              <ActiveGroupCard key={g.groupId} group={g} onPress={() => openGroup(g)} />
            ))}
          </View>
        ) : (
          <>
            <View style={query.isPlaceholderData && styles.dim}>
              <InactiveGroupsTable key={page} groups={groups} onOpen={openGroup} />
            </View>
            {(canPrev || canNext) && (
              <View style={styles.pager}>
                <Button
                  title="< Əvvəlki"
                  variant="secondary"
                  onPress={() => setInactivePage((p) => Math.max(1, p - 1))}
                  disabled={!canPrev || query.isFetching}
                  style={styles.pagerButton}
                />
                <Text style={[styles.pageInfo, { color: theme.textMuted }]}>
                  {totalPages ? `${page} / ${totalPages}` : `Səhifə ${page}`}
                </Text>
                <Button
                  title="Növbəti >"
                  variant="secondary"
                  onPress={() => setInactivePage((p) => p + 1)}
                  disabled={!canNext || query.isFetching}
                  style={styles.pagerButton}
                />
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.4 },
  segment: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.md, padding: 3 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radius.md - 3 },
  segmentText: { fontSize: 14.5, fontWeight: '700' },
  offShift: { fontSize: 13.5, textAlign: 'center' },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  list: { gap: spacing.md },
  center: { marginTop: spacing.xxl, textAlign: 'center', gap: spacing.lg },
  message: { fontSize: 15, textAlign: 'center' },
  dim: { opacity: 0.5 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.lg },
  pagerButton: { flex: 1, height: 44 },
  pageInfo: { fontSize: 13.5, fontWeight: '600' },
});
