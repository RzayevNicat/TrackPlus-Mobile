import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import type { MyTrackingGroupGetDTO } from '@/api/questions';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateTime, formatMinutes, formatPeriod } from '@/utils/format';
import { formatPendingShift, formatShift } from '@/utils/shift';

import { StatusBadge } from './StatusBadge';

/** Qrup başlığı: GET /api/MyGroups/{groupId} cavabı */
export function GroupInfoCard({ group }: { group: MyTrackingGroupGetDTO }) {
  const theme = useTheme();
  const shift = formatShift(group.shift);
  const pendingShift = formatPendingShift(group.pendingShift);
  const rows = [
    { icon: 'calendar-outline' as const, label: 'Dövr', value: formatPeriod(group.activeFrom, group.activeTo) },
    ...(shift ? [{ icon: 'time-outline' as const, label: 'İş saatları', value: shift }] : []),
    ...(pendingShift ? [{ icon: 'hourglass-outline' as const, label: 'Yeni iş saatları', value: pendingShift }] : []),
    { icon: 'navigate-outline' as const, label: 'Lokasiya intervalı', value: formatMinutes(group.locationUpdateIntervalMinutes) },
    { icon: 'log-in-outline' as const, label: 'Qrupa əlavə olunma', value: formatDateTime(group.joinedAt) },
    { icon: 'people-outline' as const, label: 'İştirakçı sayı', value: String(group.memberCount ?? '—') },
  ];

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.top}>
        <StatusBadge item={group.phase} kind="phase" />
        {group.isCurrent ? (
          <View style={[styles.live, { backgroundColor: `${theme.success}1F` }]}>
            <View style={[styles.dot, { backgroundColor: theme.success }]} />
            <Text style={[styles.liveText, { color: theme.success }]}>Aktiv</Text>
          </View>
        ) : (
          group.status && <StatusBadge kind="status" tone={group.status.toLowerCase()} />
        )}
      </View>
      {!!group.description && <Text style={[styles.description, { color: theme.text }]}>{group.description}</Text>}
      <View style={styles.rows}>
        {rows.map((r) => (
          <View key={r.label} style={styles.row}>
            <Ionicons name={r.icon} size={18} color={theme.accent} />
            <Text style={[styles.label, { color: theme.textMuted }]}>{r.label}</Text>
            <Text style={[styles.value, { color: theme.text }]}>{r.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 3 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  liveText: { fontSize: 12, fontWeight: '700' },
  description: { fontSize: 14, lineHeight: 20 },
  rows: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { fontSize: 13, width: 130 },
  value: { flex: 1, fontSize: 13.5, fontWeight: '600', textAlign: 'right' },
});
