import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { GroupListItem } from '@/api/questions';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateTime } from '@/utils/format';

import { StatusBadge } from './StatusBadge';

/** Deaktiv qruplar: cədvəl görünüşü (ad, dövr, cavab/buraxılan/gözləyən). Sətrə toxunanda detal ekranı (yalnız oxumaq) açılır. */
export function InactiveGroupsTable({
  groups,
  onOpen,
}: {
  groups: GroupListItem[];
  onOpen: (group: GroupListItem) => void;
}) {
  const theme = useTheme();

  return (
    <View style={[styles.table, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={[styles.row, styles.head, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}>
        <Text style={[styles.th, styles.colName, { color: theme.textMuted }]}>Qrup</Text>
        <Text style={[styles.th, styles.colPeriod, { color: theme.textMuted }]}>Dövr</Text>
        <Ionicons name="checkmark-circle" size={16} color={theme.success} style={styles.colNum} />
        <Ionicons name="close-circle" size={16} color={theme.danger} style={styles.colNum} />
        <Ionicons name="hourglass" size={16} color={theme.warning} style={styles.colNum} />
        <View style={styles.colChevron} />
      </View>

      {groups.map((g, i) => (
        <Pressable
          key={g.groupId}
          onPress={() => onOpen(g)}
          accessibilityRole="button"
          accessibilityLabel={`${g.groupName} qrupunu aç`}
          style={({ pressed }) => [
            styles.row,
            i > 0 && { borderTopWidth: 1, borderColor: theme.border },
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <View style={styles.colName}>
            <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
              {g.groupName}
            </Text>
            {g.status && <StatusBadge kind="status" tone={g.status.toLowerCase()} />}
            {g.status !== 'Finished' && <StatusBadge item={g.phase} kind="phase" />}
          </View>
          <View style={styles.colPeriod}>
            <Text style={[styles.period, { color: theme.textMuted }]}>{formatDateTime(g.activeFrom)}</Text>
            <Text style={[styles.period, { color: theme.textMuted }]}>{formatDateTime(g.activeTo)}</Text>
          </View>
          <Text style={[styles.num, styles.colNum, { color: theme.success }]}>{g.answeredCount ?? '–'}</Text>
          <Text style={[styles.num, styles.colNum, { color: theme.danger }]}>{g.missedCount ?? '–'}</Text>
          <Text style={[styles.num, styles.colNum, { color: theme.warning }]}>{g.pendingCount ?? '–'}</Text>
          <View style={styles.colChevron}>
            <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.md, gap: 4 },
  head: { paddingVertical: spacing.sm, borderBottomWidth: 1 },
  th: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  colName: { flex: 1.5, gap: 4 },
  colPeriod: { flex: 1.3, gap: 2 },
  colNum: { width: 28, textAlign: 'center' },
  colChevron: { width: 22, alignItems: 'center' },
  name: { fontSize: 14.5, fontWeight: '700' },
  period: { fontSize: 11.5 },
  num: { fontSize: 15, fontWeight: '800' },
});
