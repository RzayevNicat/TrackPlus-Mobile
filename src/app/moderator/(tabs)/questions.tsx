import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { managerKeys, useBatchesQuery, useManagerMutation } from '@/api/manager/queries';
import { batchesApi } from '@/api/manager/service';
import type { QuestionAssignmentFilter, QuestionBatch } from '@/api/manager/types';
import { BatchDetailSheet, CreateBatchSheet } from '@/components/manager/batchForms';
import { BatchGroupFilter } from '@/components/manager/BatchGroupFilter';
import {
  ActionRow,
  Card,
  CardTitle,
  IconButton,
  InfoRow,
  PagedList,
  Segments,
  TabHeader,
  confirmAction,
  useDebounced,
} from '@/components/manager/common';
import { AssignBatchSheet, AssignmentsList } from '@/components/manager/questionForms';
import { TextField, useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateTime } from '@/utils/format';

type Tab = 'batches' | 'assignments';

/** Sual şablonları və təyinatlar. İşçilərin cavabları qrup üzvünün detalındadır. */
export default function ManagerQuestionsScreen() {
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('batches');
  const [creating, setCreating] = useState(false);
  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: theme.background }]}>
      <TabHeader
        title="Şablonlar"
        right={tab === 'batches' && <IconButton icon="add" label="Şablon yarat" onPress={() => setCreating(true)} />}
      />
      <View style={styles.padded}>
        <Segments
          items={[
            { value: 'batches', label: 'Sual şablonları' },
            { value: 'assignments', label: 'Təyinatlar' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'batches' ? <BatchesTab /> : <AssignmentsTab />}
      {creating && <CreateBatchSheet onClose={() => setCreating(false)} />}
    </SafeAreaView>
  );
}

/** Şablon: ad və suallar; təyinat şablona edilir */
function BatchesTab() {
  const theme = useTheme();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search.trim());
  const query = useBatchesQuery(debounced || undefined);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<QuestionBatch | null>(null);
  const remove = useManagerMutation((id: string) => batchesApi.remove(id), [managerKeys.batches]);

  const confirmRemove = (b: QuestionBatch) =>
    confirmAction('Silməni təsdiqləyin', `"${b.name}" şablonu silinsin?`, () =>
      remove.mutate(b.id, {
        onSuccess: (message) => toast.success(message || 'Şablon silindi'),
      }),
    );

  return (
    <View style={styles.flex}>
      <View style={styles.padded}>
        <TextField icon="search-outline" placeholder="Şablonun adı" value={search} onChangeText={setSearch} />
      </View>
      <PagedList
        query={query}
        emptyText="Sual şablonu yoxdur"
        countLabel="şablon"
        renderItem={(b) => (
          <Card>
            <CardTitle>{b.name}</CardTitle>
            <InfoRow label="Sual sayı" value={String(b.questionCount ?? 0)} />
            <InfoRow label="Təyin olunduğu qrup sayı" value={String(b.groupCount ?? 0)} />
            <InfoRow
              label="Dəyişiklik"
              value={b.isLocked ? 'Bağlıdır — aktiv qrupa təyin olunub' : 'Açıqdır'}
              color={b.isLocked ? theme.warning : theme.success}
            />
            <InfoRow label="Yaradılıb" value={formatDateTime(b.createdAt)} />
            <ActionRow
              actions={[
                { title: 'Təyin et', primary: true, onPress: () => setAssigning(b) },
                { title: 'Suallar', onPress: () => setDetailId(b.id) },
                {
                  title: 'Sil',
                  danger: true,
                  disabled: b.isLocked,
                  onPress: () => confirmRemove(b),
                  loading: remove.isPending && remove.variables === b.id,
                },
              ]}
            />
          </Card>
        )}
      />
      {detailId && <BatchDetailSheet batchId={detailId} onClose={() => setDetailId(null)} />}
      {assigning && <AssignBatchSheet batch={assigning} onClose={() => setAssigning(null)} />}
    </View>
  );
}

function AssignmentsTab() {
  const [filter, setFilter] = useState<QuestionAssignmentFilter>({});
  return (
    <AssignmentsList
      filter={filter}
      header={<BatchGroupFilter filter={filter} onChange={(patch) => setFilter((f) => ({ ...f, ...patch }))} />}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  padded: { paddingHorizontal: spacing.lg },
});
