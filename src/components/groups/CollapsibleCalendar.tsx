import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateKey, todayKey } from '@/utils/format';

import { GroupCalendar, type CalendarProps } from './GroupCalendar';

/**
 * Yığılan təqvim: ilk açılanda bağlıdır, yalnız seçilmiş tarix göstərilir.
 * Başlığa toxunanda genişlənir; gün seçiləndə yenidən yığılır.
 */
export function CollapsibleCalendar(props: CalendarProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const summary = props.selected
    ? `${formatDateKey(props.selected)}${props.selected === todayKey() ? ' · Bu gün' : ''}`
    : '—';

  return (
    <View>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel="Təqvim"
        style={({ pressed }) => [
          styles.header,
          { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Ionicons name="calendar-outline" size={22} color={theme.accent} />
        <View style={styles.texts}>
          <Text style={[styles.label, { color: theme.textMuted }]}>Təqvim</Text>
          <Text style={[styles.value, { color: theme.text }]}>{summary}</Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.textMuted} />
      </Pressable>
      {open && (
        <View style={styles.body}>
          <GroupCalendar
            {...props}
            onSelect={(key) => {
              props.onSelect(key);
              setOpen(false);
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg },
  texts: { flex: 1, gap: 2 },
  label: { fontSize: 12 },
  value: { fontSize: 15.5, fontWeight: '700' },
  body: { marginTop: spacing.sm },
});
