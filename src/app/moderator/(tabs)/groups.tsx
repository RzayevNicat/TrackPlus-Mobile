import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGroupsQuery } from '@/api/manager/queries';
import {
  Card,
  CardTitle,
  GroupStatusBadge,
  IconButton,
  InfoRow,
  PagedList,
  Segments,
  TabHeader,
  useDebounced,
} from '@/components/manager/common';
import { GroupFormSheet } from '@/components/manager/groupForms';
import { TextField } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatPeriod } from '@/utils/format';
import type { GroupStatus } from '@/utils/groupStatus';
import { groupPendingShiftLabel, groupShiftLabel } from '@/utils/shift';

type StatusTab = 'all' | GroupStatus;

/** İzləmə qrupları: axtarış, status filtri, yaratmaq. Digər əməliyyatlar qrupun detalındadır. */
export default function ManagerGroupsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusTab>('all');
  const [creating, setCreating] = useState(false);
  const debounced = useDebounced(search.trim());
  const query = useGroupsQuery({
    Search: debounced || undefined,
    Status: status === 'all' ? undefined : status,
  });

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <TabHeader
        title="Qruplar"
        right={<IconButton icon="add" label="Qrup yarat" onPress={() => setCreating(true)} />}
      />
      <View style={styles.filters}>
        <TextField icon="search-outline" placeholder="Qrup adı" value={search} onChangeText={setSearch} />
        <Segments
          items={[
            { value: 'all', label: 'Hamısı' },
            { value: 'Deactivated', label: 'Yeni' },
            { value: 'Activated', label: 'Aktiv' },
            { value: 'Finished', label: 'Bitmiş' },
          ]}
          value={status}
          onChange={setStatus}
        />
      </View>
      <PagedList
        query={query}
        emptyText="Qrup yoxdur"
        countLabel="qrup"
        renderItem={(g) => (
          <Card onPress={() => router.push({ pathname: '/moderator/group/[groupId]', params: { groupId: g.id } })}>
            <CardTitle right={<GroupStatusBadge status={g.status} />}>{g.name}</CardTitle>
            {!!g.description && <InfoRow label="Açıqlama" value={g.description} />}
            <InfoRow label="Üzv sayı" value={String(g.memberCount ?? 0)} />
            <InfoRow label="Dövr" value={formatPeriod(g.activeFrom, g.activeTo)} />
            <InfoRow label="İş saatı" value={groupShiftLabel(g)} note={groupPendingShiftLabel(g)} />
          </Card>
        )}
      />
      {creating && <GroupFormSheet onClose={() => setCreating(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  filters: { paddingHorizontal: spacing.lg },
});
