import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { getErrorMessage } from '@/api/errors';
import {
  managerKeys,
  useAssignmentsQuery,
  useFrequenciesQuery,
  useGroupOptionsQuery,
  useManagerMutation,
  useTrackingGroupQuery,
} from '@/api/manager/queries';
import { batchesApi } from '@/api/manager/service';
import type {
  QuestionAssign,
  QuestionAssignment,
  QuestionAssignmentFilter,
  QuestionBatch,
} from '@/api/manager/types';
import { useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateTime } from '@/utils/format';
import { isGroupFinished } from '@/utils/groupStatus';

import { Card, CardTitle, IconButton, InfoRow, PagedList, Segments, confirmAction } from './common';
import { MultiSelectField, SelectField } from './Select';
import { Sheet } from './Sheet';

/** Sual şablonunu qrupun hamısına və ya seçilmiş üzvlərə təyin etmək */
export function AssignBatchSheet({ batch, onClose }: { batch: QuestionBatch; onClose: () => void }) {
  const theme = useTheme();
  const toast = useToast();
  const [groupId, setGroupId] = useState<string>();
  const [target, setTarget] = useState<'group' | 'users'>('group');
  const [userIds, setUserIds] = useState<string[]>([]);
  const [frequency, setFrequency] = useState<number>();
  const [submitted, setSubmitted] = useState(false);
  const groups = useGroupOptionsQuery();
  // Backend-də "bitməmişlər" filtri yoxdur (Status yalnız bir dəyər qəbul edir): bitmiş qruplar burada çıxarılır
  const openGroups = groups.data?.filter((g) => !isGroupFinished(g));
  const group = useTrackingGroupQuery(target === 'users' ? (groupId ?? '') : '');
  const frequencies = useFrequenciesQuery();
  const mutation = useManagerMutation(
    (data: QuestionAssign) => batchesApi.assign(batch.id, data),
    [managerKeys.assignments, managerKeys.batches],
  );

  const usersError = target === 'users' && !userIds.length ? 'Ən azı bir üzv seçin' : null;
  const submit = () => {
    setSubmitted(true);
    // Pəncərə açıq qalanda seçilmiş qrup bitə bilər
    const selected = groups.data?.find((g) => g.id === groupId);
    if (!selected || isGroupFinished(selected)) {
      setGroupId(undefined);
      setUserIds([]);
      return;
    }
    if (frequency === undefined || usersError) return;
    mutation.mutate(
      { trackingGroupId: selected.id, userIds: target === 'users' ? userIds : null, frequency },
      {
        onSuccess: (message) => {
          onClose();
          toast.success(message || 'Şablon təyin edildi');
        },
      },
    );
  };

  return (
    <Sheet
      title="Şablonu təyin et"
      onClose={onClose}
      error={mutation.error && getErrorMessage(mutation.error)}
      submit={{ title: 'Təyin et', onPress: submit, loading: mutation.isPending }}
    >
      <Text style={[styles.question, { color: theme.textMuted }]}>{batch.name}</Text>
      <SelectField
        label="Qrup"
        placeholder="Qrup seçin"
        options={openGroups?.map((g) => ({ value: g.id, label: g.name }))}
        source={groups}
        value={groupId}
        onChange={(v) => {
          setGroupId(v);
          setUserIds([]);
        }}
        error={submitted && !groupId ? 'Qrupu seçin' : null}
      />
      <Segments
        items={[
          { value: 'group', label: 'Bütün qrup' },
          { value: 'users', label: 'Seçilmiş üzvlər' },
        ]}
        value={target}
        onChange={setTarget}
      />
      {target === 'users' && (
        <MultiSelectField
          label="Üzvlər"
          placeholder={groupId ? 'Üzvləri seçin' : 'Əvvəlcə qrupu seçin'}
          options={
            group.data ? (group.data.members ?? []).map((m) => ({ value: m.userId, label: m.fullName })) : undefined
          }
          source={group}
          disabled={!groupId}
          values={userIds}
          onChange={setUserIds}
          error={submitted ? usersError : null}
        />
      )}
      <SelectField
        label="Tezlik"
        placeholder="Tezliyi seçin"
        options={frequencies.data}
        source={frequencies}
        value={frequency}
        onChange={setFrequency}
        error={submitted && frequency === undefined ? 'Tezliyi seçin' : null}
      />
    </Sheet>
  );
}

/** Şablon təyinatları: Şablonlar ekranında və qrup detalında */
export function AssignmentsList({
  filter,
  header,
  hideGroup,
  readOnly,
}: {
  filter: QuestionAssignmentFilter;
  header?: React.ReactElement;
  hideGroup?: boolean;
  /** Bitmiş qrupda: təyinatı silmək olmur */
  readOnly?: boolean;
}) {
  const toast = useToast();
  const query = useAssignmentsQuery(filter);
  const remove = useManagerMutation(
    (id: string) => batchesApi.removeAssignment(id),
    [managerKeys.assignments, managerKeys.batches],
  );

  const confirmRemove = (a: QuestionAssignment) =>
    confirmAction('Təyinatı sil', 'Bu şablonun sualları artıq verilməyəcək. Davam edilsin?', () =>
      remove.mutate(a.id, {
        onSuccess: (message) => toast.success(message || 'Təyinat silindi'),
      }),
    );

  return (
    <PagedList
      query={query}
      header={header}
      emptyText="Təyinat yoxdur"
      countLabel="təyinat"
      renderItem={(a) => (
        <Card>
          <CardTitle
            right={
              !readOnly && <IconButton icon="trash-outline" label="Təyinatı sil" onPress={() => confirmRemove(a)} />
            }
          >
            {a.questionBatchName}
          </CardTitle>
          {!hideGroup && <InfoRow label="Qrup" value={a.trackingGroupName} />}
          <InfoRow label="Kimə" value={a.fullName ?? 'Bütün qrup'} />
          <InfoRow label="Tezlik" value={a.frequency?.label} />
          <InfoRow label="Təyin edilib" value={formatDateTime(a.createdAt ?? a.assignedAt)} />
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  question: { fontSize: 14.5, lineHeight: 20, marginBottom: spacing.md },
});
