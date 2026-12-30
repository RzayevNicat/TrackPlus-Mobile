import { StyleSheet, View } from 'react-native';

import { useBatchOptionsQuery, useGroupOptionsQuery } from '@/api/manager/queries';
import { spacing } from '@/theme/colors';

import { SelectField } from './Select';

/** Şablon və qrup filtri */
export function BatchGroupFilter({
  filter,
  onChange,
}: {
  filter: { QuestionBatchId?: string; TrackingGroupId?: string };
  onChange: (patch: { QuestionBatchId?: string; TrackingGroupId?: string }) => void;
}) {
  const batches = useBatchOptionsQuery();
  const groups = useGroupOptionsQuery();
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <SelectField
          label="Sual şablonu"
          placeholder="Hamısı"
          options={batches.data?.map((b) => ({ value: b.id, label: b.name }))}
          source={batches}
          value={filter.QuestionBatchId}
          onChange={(QuestionBatchId) => onChange({ QuestionBatchId })}
          clearable
        />
      </View>
      <View style={styles.flex}>
        <SelectField
          label="Qrup"
          placeholder="Hamısı"
          options={groups.data?.map((g) => ({ value: g.id, label: g.name }))}
          source={groups}
          value={filter.TrackingGroupId}
          onChange={(TrackingGroupId) => onChange({ TrackingGroupId })}
          clearable
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
});
