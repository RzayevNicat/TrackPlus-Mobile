import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GroupCalendar } from '@/components/groups/GroupCalendar';
import { FieldLabel, TextField } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { addDays, bakuDateKey } from '@/utils/bakuTime';
import { formatDateKey } from '@/utils/format';

import { Sheet } from './Sheet';

/** Sistemin başlanğıcından əvvəlki tarixlərə ehtiyac yoxdur */
const DEFAULT_MIN_KEY = '2024-01-01';

interface DateFieldProps {
  label: string;
  /** Adın yanındakı sual işarəsinə toxunanda açılan izah */
  help?: string;
  /** "YYYY-MM-DD" (Bakı) */
  value: string | null;
  onChange: (key: string | null) => void;
  minKey?: string;
  maxKey?: string;
  clearable?: boolean;
  error?: string | null;
}

/** Tarix seçimi. "Bu gün" serverin vaxtından hesablanır. */
export function DateField({
  label,
  help,
  value,
  onChange,
  minKey = DEFAULT_MIN_KEY,
  maxKey,
  clearable,
  error,
}: DateFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const today = bakuDateKey();
  const lastKey = maxKey ?? addDays(today, 730);
  return (
    <View style={styles.wrapper}>
      <FieldLabel label={label} help={help} />
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatDateKey(value) : 'seçilməyib'}`}
        style={[styles.field, { backgroundColor: theme.surfaceAlt, borderColor: error ? theme.danger : theme.border }]}
      >
        <Text style={[styles.value, { color: value ? theme.text : theme.placeholder }]} numberOfLines={1}>
          {value ? formatDateKey(value) : 'Seçin'}
        </Text>
        {clearable && value ? (
          <Pressable
            onPress={() => onChange(null)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`${label}: təmizlə`}
          >
            <Ionicons name="close-circle" size={20} color={theme.textMuted} />
          </Pressable>
        ) : (
          <Ionicons name="calendar-outline" size={18} color={theme.textMuted} />
        )}
      </Pressable>
      {!!error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <GroupCalendar
            minKey={minKey}
            maxKey={lastKey}
            selected={value}
            initialKey={minKey > today ? minKey : lastKey < today ? lastKey : today}
            today={today}
            marks={{}}
            showLegend={false}
            onSelect={(key) => {
              onChange(key);
              setOpen(false);
            }}
          />
        </Sheet>
      )}
    </View>
  );
}

/** Rəqəmləri yazdıqca "HH:mm" formatına salır */
export const maskTime = (text: string): string => {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
};

interface DateTimeFieldProps extends Omit<DateFieldProps, 'clearable'> {
  /** "HH:mm" (Bakı) */
  time: string;
  onChangeTime: (time: string) => void;
}

export function DateTimeField({ time, onChangeTime, error, ...date }: DateTimeFieldProps) {
  const theme = useTheme();
  return (
    <View>
      <View style={styles.row}>
        <View style={styles.date}>
          <DateField {...date} />
        </View>
        <View style={styles.time}>
          <TextField
            label="Saat"
            value={time}
            onChangeText={(t) => onChangeTime(maskTime(t))}
            placeholder="HH:mm"
            keyboardType="number-pad"
            maxLength={5}
          />
        </View>
      </View>
      {!!error && <Text style={[styles.rowError, { color: theme.danger }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 50,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  value: { flex: 1, fontSize: 15.5 },
  error: { fontSize: 12.5, marginTop: 6, marginLeft: 2 },
  row: { flexDirection: 'row', gap: spacing.sm },
  date: { flex: 1 },
  time: { width: 92 },
  rowError: { fontSize: 12.5, marginTop: -spacing.sm, marginBottom: spacing.md, marginLeft: 2 },
});
