import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { managerKeys, useGroupOptionsQuery, useManagerMutation, useMissedUpdatesQuery } from '@/api/manager/queries';
import { missedApi } from '@/api/manager/service';
import {
  ActionRow,
  BackHeader,
  Badge,
  Card,
  CardTitle,
  InfoRow,
  PagedList,
  Segments,
} from '@/components/manager/common';
import { DateField } from '@/components/manager/DateField';
import { SelectField } from '@/components/manager/Select';
import { Button, useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { bakuDateKey, dayEnd, dayStart } from '@/utils/bakuTime';
import { formatDateTime } from '@/utils/format';

type Status = 'new' | 'seen' | 'all';

/** Vaxtında lokasiya göndərməyən işçilər haqqında bildirişlər */
export default function AlertsScreen() {
  const theme = useTheme();
  const toast = useToast();
  const [status, setStatus] = useState<Status>('new');
  const [groupId, setGroupId] = useState<string>();
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const groups = useGroupOptionsQuery();
  const query = useMissedUpdatesQuery({
    IsSeen: status === 'all' ? undefined : status === 'seen',
    TrackingGroupId: groupId,
    // Backend yerli (Bakı) vaxtla müqayisə edir: UTC-yə çevrilmədən göndərilir
    From: from ? dayStart(from) : undefined,
    To: to ? dayEnd(to) : undefined,
  });
  const seen = useManagerMutation((id: string) => missedApi.seen(id), [managerKeys.missed]);
  const seenAll = useManagerMutation(() => missedApi.seenAll(groupId), [managerKeys.missed]);
  const today = bakuDateKey();

  const feedback = {
    onSuccess: (message: string) => toast.success(message || 'Görüldü kimi qeyd edildi'),
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.flex, { backgroundColor: theme.background }]}>
      <BackHeader title="Bildirişlər" />
      <PagedList
        query={query}
        emptyText="Bildiriş yoxdur"
        countLabel="bildiriş"
        header={
          <>
            <Segments
              items={[
                { value: 'new', label: 'Yeni' },
                { value: 'seen', label: 'Görülüb' },
                { value: 'all', label: 'Hamısı' },
              ]}
              value={status}
              onChange={setStatus}
            />
            {!groups.isError && (
              <SelectField
                label="Qrup"
                placeholder="Bütün qruplar"
                options={groups.data?.map((g) => ({ value: g.id, label: g.name }))}
                source={groups}
                value={groupId}
                onChange={setGroupId}
                clearable
              />
            )}
            <View style={styles.row}>
              <View style={styles.flex}>
                <DateField label="Başlanğıc" value={from} onChange={setFrom} maxKey={to ?? today} clearable />
              </View>
              <View style={styles.flex}>
                <DateField
                  label="Son"
                  value={to}
                  onChange={setTo}
                  minKey={from ?? undefined}
                  maxKey={today}
                  clearable
                />
              </View>
            </View>
            {status !== 'seen' && (
              <Button
                title={groupId ? 'Bu qrupun hamısını görüldü et' : 'Hamısını görüldü et'}
                variant="secondary"
                loading={seenAll.isPending}
                onPress={() => seenAll.mutate(undefined, feedback)}
                style={styles.seenAll}
              />
            )}
          </>
        }
        renderItem={(m) => (
          <Card>
            <CardTitle
              right={
                <Badge label={m.isSeen ? 'Görülüb' : 'Yeni'} color={m.isSeen ? theme.status.neutral : theme.danger} />
              }
            >
              {m.fullName}
            </CardTitle>
            <InfoRow label="Qrup" value={m.trackingGroupName} />
            <InfoRow label="Lokasiyanın gözlənildiyi vaxt" value={formatDateTime(m.expectedAt)} />
            <View style={styles.statusRow}>
              <Text style={[styles.statusLabel, { color: theme.textMuted }]}>Lokasiya statusu</Text>
              {m.status ? <Badge label={m.status.label} color={theme.danger} /> : <Text style={{ color: theme.text }}>—</Text>}
            </View>
            {!m.isSeen && (
              <ActionRow
                actions={[
                  {
                    title: 'Görüldü',
                    primary: true,
                    loading: seen.isPending && seen.variables === m.id,
                    onPress: () => seen.mutate(m.id, feedback),
                  },
                ]}
              />
            )}
          </Card>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  statusLabel: { fontSize: 13.5 },
  seenAll: { marginBottom: spacing.md },
});
