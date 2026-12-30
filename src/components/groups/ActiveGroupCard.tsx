import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { GroupListItem } from '@/api/questions';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatPeriod } from '@/utils/format';
import { formatShift } from '@/utils/shift';

import { StatusBadge } from './StatusBadge';

/** Aktiv qrup: yığcam kart (ad, interval, aktivlik). Toxunanda qrupun detal ekranı açılır. */
export function ActiveGroupCard({ group, onPress }: { group: GroupListItem; onPress: () => void }) {
  const theme = useTheme();
  const shift = formatShift(group.shift);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${group.groupName} qrupunu aç`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: theme.brandSoft }]}>
        <Ionicons name="people" size={24} color={theme.title} />
      </View>
      <View style={styles.body}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
          {group.groupName}
        </Text>
        <View style={styles.period}>
          <Ionicons name="calendar-outline" size={14} color={theme.textMuted} />
          <Text style={[styles.periodText, { color: theme.textMuted }]}>
            {formatPeriod(group.activeFrom, group.activeTo)}
          </Text>
        </View>
        {!!shift && (
          <View style={styles.period}>
            <Ionicons name="time-outline" size={14} color={theme.textMuted} />
            <Text style={[styles.periodText, { color: theme.textMuted }]}>İş saatları {shift}</Text>
          </View>
        )}
        <View style={styles.badges}>
          <View style={[styles.live, { backgroundColor: `${theme.success}1F` }]}>
            <View style={[styles.dot, { backgroundColor: theme.success }]} />
            <Text style={[styles.liveText, { color: theme.success }]}>Aktiv</Text>
          </View>
          <StatusBadge item={group.phase} kind="phase" />
        </View>
      </View>
      <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 6 },
  name: { fontSize: 17, fontWeight: '800' },
  period: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  periodText: { fontSize: 12.5, flexShrink: 1 },
  badges: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 3 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  liveText: { fontSize: 12, fontWeight: '700' },
});
