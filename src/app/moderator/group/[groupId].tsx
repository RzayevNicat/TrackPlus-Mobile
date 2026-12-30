import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  TRACKING_REFETCH_MS,
  managerKeys,
  useCurrentLocationsQuery,
  useGroupLastLocationsQuery,
  useManagerMutation,
  useTrackingGroupQuery,
} from '@/api/manager/queries';
import { groupsApi } from '@/api/manager/service';
import type { TrackingGroup, TrackingGroupMember } from '@/api/manager/types';
import { useAuth } from '@/auth/AuthContext';
import type { MenuAction } from '@/components/manager/ActionsMenu';
import { AppMap } from '@/components/manager/AppMap';
import {
  ActionRow,
  BackHeader,
  Card,
  CardTitle,
  GroupStatusBadge,
  InfoRow,
  QueryState,
  Segments,
  confirmAction,
  usePullRefresh,
} from '@/components/manager/common';
import {
  ActivateGroupSheet,
  AddMembersSheet,
  ChangePeriodSheet,
  GroupFormSheet,
  IntervalSheet,
  ShiftSheet,
} from '@/components/manager/groupForms';
import { LocationCard, toMapPoints } from '@/components/manager/locations';
import { AssignmentsList } from '@/components/manager/questionForms';
import { Button, useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateTime, formatMinutes } from '@/utils/format';
import { canChangeGroupPeriod, isGroupFinished } from '@/utils/groupStatus';
import { NO_SHIFT, groupPendingShiftLabel, groupShiftLabel, pendingShiftLabel, shiftLabel } from '@/utils/shift';

type Tab = 'members' | 'locations' | 'questions';
type OpenSheet = 'edit' | 'activate' | 'period' | 'interval' | 'shift' | 'members' | TrackingGroupMember | null;

const FINISH_WARNING =
  'İndi bitirsəniz, qrupu yenidən aktivləşdirə bilməyəcəksiniz. Bunun üçün məlumatlarla yeni qrup yaratmalı olacaqsınız.';

const intervalsOf = (group: TrackingGroup): number[] =>
  [
    ...new Set((group.members ?? []).map((m) => m.locationUpdateIntervalMinutes).filter((v): v is number => v != null)),
  ].sort((a, b) => a - b);

/** İzləmə qrupunun detalı: məlumat, əməliyyatlar, üzvlər, lokasiyalar və sual təyinatları */
export default function ManagerGroupScreen() {
  const theme = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canLocations = hasPermission('view_locations');
  const canQuestions = hasPermission('manage_questions');
  const { groupId = '' } = useLocalSearchParams<{ groupId: string }>();
  const [tab, setTab] = useState<Tab>('members');
  const [sheet, setSheet] = useState<OpenSheet>(null);

  const query = useTrackingGroupQuery(groupId);
  // Bitmiş qrup yalnız oxunur: heç bir əməliyyat göstərilmir.
  // Cari lokasiyası da olmur: hər üzvün son lokasiyası tarixçədən bir dəfə götürülür
  const finished = query.data?.status === 'Finished';
  const showLocations = canLocations && tab === 'locations' && !!query.data;
  const current = useCurrentLocationsQuery(groupId, {
    enabled: showLocations && !finished,
    intervalMs: TRACKING_REFETCH_MS,
  });
  const last = useGroupLastLocationsQuery(groupId, query.data?.members ?? [], showLocations && finished);
  const locations = finished ? last : current;
  const refreshControl = usePullRefresh(() =>
    Promise.all([query.refetch(), tab === 'locations' && locations.refetch()]),
  );

  // Qrup bitəndə və ya silinəndə şablonun kilidi açıla bilər
  const changes = [managerKeys.groups, managerKeys.locations, managerKeys.batches];
  const finish = useManagerMutation(() => groupsApi.finish(groupId), changes);
  // Silinmiş qrupun detalı yenidən sorğulanmasın: siyahı ekrana qayıdanda özü yenilənir
  const remove = useManagerMutation(
    () => groupsApi.remove(groupId),
    [
      [...managerKeys.groups, 'list'],
      [...managerKeys.groups, 'all'],
      [...managerKeys.groups, 'active-count'],
      managerKeys.locations,
      managerKeys.batches,
    ],
  );
  const removeMember = useManagerMutation((userId: string) => groupsApi.removeMember(groupId, userId), changes);

  const done = (fallback: string) => ({ onSuccess: (message: string) => toast.success(message || fallback) });

  const group = query.data;
  if (!group) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={[styles.flex, { backgroundColor: theme.background }]}>
        <BackHeader title="Qrup" />
        <QueryState pending={query.isPending} error={query.error} onRetry={query.refetch} emptyText="Qrup tapılmadı" />
      </SafeAreaView>
    );
  }

  const intervals = intervalsOf(group);
  const intervalText = !intervals.length
    ? '—'
    : intervals.length === 1
      ? `Hər ${formatMinutes(intervals[0])}`
      : `${intervals[0]}–${intervals[intervals.length - 1]} dəq (üzvə görə)`;

  const menuActions: MenuAction[] = [
    { title: 'Redaktə et', onPress: () => setSheet('edit') },
    { title: 'İntervalı dəyiş', onPress: () => setSheet('interval') },
    ...(isGroupFinished(group) ? [] : [{ title: 'İş saatını dəyiş', onPress: () => setSheet('shift') }]),
    ...(canChangeGroupPeriod(group) ? [{ title: 'Müddəti dəyiş', onPress: () => setSheet('period') }] : []),
    ...(group.canFinish === true
      ? [
          {
            title: 'Bitir',
            danger: true,
            divided: true,
            onPress: () =>
              confirmAction('Qrupu bitir', FINISH_WARNING, () => finish.mutate(undefined, done('Qrup bitirildi'))),
          },
        ]
      : []),
    {
      title: 'Sil',
      danger: true,
      divided: group.canFinish !== true,
      onPress: () =>
        confirmAction('Silməni təsdiqləyin', `"${group.name}" qrupu silinsin?`, () =>
          remove.mutate(undefined, {
            onSuccess: (message) => {
              toast.success(message || 'Qrup silindi');
              if (router.canGoBack()) router.back();
              else router.replace('/moderator/groups');
            },
          }),
        ),
    },
  ];

  const header = (
    <>
      <Card>
        <CardTitle right={<GroupStatusBadge status={group.status} />}>{group.name}</CardTitle>
        <InfoRow label="İzləmə intervalı" value={intervalText} />
        <InfoRow label="Başlama" value={formatDateTime(group.activeFrom)} />
        <InfoRow label="Bitmə" value={formatDateTime(group.activeTo)} />
        <InfoRow label="Açıqlama" value={group.description} />
        <InfoRow label="İş saatı" value={groupShiftLabel(group, '-')} note={groupPendingShiftLabel(group)} />
        <ActionRow
          actions={[
            ...(group.status === 'Activated' && canLocations
              ? [
                  {
                    title: 'İzləməyə keç',
                    primary: true,
                    onPress: () =>
                      router.navigate({ pathname: '/moderator/tracking', params: { groupId: group.id } }),
                  },
                ]
              : []),
            ...(group.canActivate === true
              ? [{ title: 'Aktivləşdir', primary: true, onPress: () => setSheet('activate') }]
              : []),
          ]}
          menu={
            finished
              ? undefined
              : { title: 'Əməliyyatlar', actions: menuActions, loading: finish.isPending || remove.isPending }
          }
        />
      </Card>
      {(canLocations || canQuestions) && (
        <Segments<Tab>
          items={[
            { value: 'members', label: `Üzvlər (${group.members?.length ?? group.memberCount})` },
            ...(canLocations ? [{ value: 'locations' as const, label: 'Lokasiyalar' }] : []),
            ...(canQuestions ? [{ value: 'questions' as const, label: 'Sual təyinatları' }] : []),
          ]}
          value={tab}
          onChange={setTab}
        />
      )}
    </>
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.flex, { backgroundColor: theme.background }]}>
      <BackHeader title={group.name} />
      {tab === 'questions' ? (
        <AssignmentsList
          filter={{ TrackingGroupId: group.id }}
          hideGroup
          readOnly={finished}
          header={
            <>
              {header}
              {!finished && (
                <Button
                  title="Sual şablonu təyin et"
                  variant="secondary"
                  onPress={() => router.navigate('/moderator/questions')}
                  style={styles.button}
                />
              )}
            </>
          }
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content} refreshControl={refreshControl}>
          {header}
          {tab === 'members' ? (
            <>
              {!finished && (
                <Button title="Üzv əlavə et" onPress={() => setSheet('members')} style={styles.button} />
              )}
              {group.members?.length ? (
                group.members.map((m) => (
                  <Card
                    key={m.userId}
                    onPress={() =>
                      router.push({
                        pathname: '/moderator/group/[groupId]/[userId]',
                        params: { groupId: group.id, userId: m.userId },
                      })
                    }
                  >
                    <CardTitle>{m.fullName}</CardTitle>
                    <InfoRow label="Telefon" value={m.phoneNumber} />
                    <InfoRow label="Email" value={m.email} />
                    <InfoRow label="İnterval" value={formatMinutes(m.locationUpdateIntervalMinutes)} />
                    <InfoRow
                      label="İş saatı"
                      value={shiftLabel(m.shift) ?? NO_SHIFT}
                      note={pendingShiftLabel(m.pendingShift)}
                    />
                    {!finished && (
                      <ActionRow
                        actions={[
                          { title: 'İnterval', onPress: () => setSheet(m) },
                          {
                            title: 'Çıxar',
                            danger: true,
                            loading: removeMember.isPending && removeMember.variables === m.userId,
                            onPress: () =>
                              confirmAction('Üzvü çıxar', `${m.fullName} qrupdan çıxarılsın?`, () =>
                                removeMember.mutate(m.userId, done('Üzv çıxarıldı')),
                              ),
                          },
                        ]}
                      />
                    )}
                  </Card>
                ))
              ) : (
                <QueryState pending={false} error={null} onRetry={query.refetch} emptyText="Üzv yoxdur" />
              )}
            </>
          ) : (
            <>
              <AppMap points={toMapPoints(locations.data)} />
              {locations.data?.length ? (
                locations.data.map((l) => <LocationCard key={l.userId} location={l} trip={group} showLive={!finished} />)
              ) : (
                <QueryState
                  pending={locations.isPending}
                  error={locations.error}
                  onRetry={locations.refetch}
                  emptyText="Lokasiya məlumatı yoxdur"
                />
              )}
            </>
          )}
        </ScrollView>
      )}

      {sheet === 'edit' && <GroupFormSheet group={group} onClose={() => setSheet(null)} />}
      {sheet === 'activate' && <ActivateGroupSheet group={group} onClose={() => setSheet(null)} />}
      {sheet === 'shift' && <ShiftSheet group={group} onClose={() => setSheet(null)} />}
      {sheet === 'period' && <ChangePeriodSheet group={group} onClose={() => setSheet(null)} />}
      {sheet === 'members' && <AddMembersSheet group={group} onClose={() => setSheet(null)} />}
      {sheet === 'interval' && (
        <IntervalSheet
          groupId={group.id}
          title="Qrupun intervalı"
          initial={intervals.length === 1 ? intervals[0] : null}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet !== null && typeof sheet === 'object' && (
        <IntervalSheet
          groupId={group.id}
          userId={sheet.userId}
          title={`İnterval: ${sheet.fullName}`}
          initial={sheet.locationUpdateIntervalMinutes}
          onClose={() => setSheet(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  button: { marginBottom: spacing.md },
});
