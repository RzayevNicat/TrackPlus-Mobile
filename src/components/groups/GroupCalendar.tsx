import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { QuestionStateDTO } from '@/api/questions';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { dateKeyFromParts, todayKey } from '@/utils/format';

import { questionStateColor } from './StatusBadge';

const MONTHS = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'İyun',
  'İyul',
  'Avqust',
  'Sentyabr',
  'Oktyabr',
  'Noyabr',
  'Dekabr',
];
const WEEKDAYS = ['B.e.', 'Ç.a.', 'Ç.', 'C.a.', 'C.', 'Ş.', 'B.'];

const monthOf = (key: string) => ({ year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) - 1 });

/** Təkrarsız vəziyyətlər, dəyər sırası ilə */
const uniqueStates = (states: QuestionStateDTO[]): QuestionStateDTO[] =>
  [...new Map(states.map((s) => [s.value, s])).values()].sort((a, b) => a.value - b.value);

export interface CalendarProps {
  /** Seçilə bilən aralıq (daxil olmaqla), "YYYY-MM-DD" */
  minKey: string;
  maxKey: string;
  selected: string | null;
  onSelect: (key: string) => void;
  /** Gün → həmin gündəki sualların vəziyyətləri */
  marks: Record<string, QuestionStateDTO[]>;
  /** Seçim yoxdursa açılan ay; verilməzsə maxKey-in ayı */
  initialKey?: string;
  /** Bu günün açarı; verilməzsə cihazın tarixi */
  today?: string;
  /** Nöqtələrin izahı (sual vəziyyətləri) */
  showLegend?: boolean;
}

/**
 * Sadə aylıq təqvim. Yalnız [minKey, maxKey] aralığındakı günlər seçilir (qrupun başlanğıcından bu günə qədər).
 * Günün altındakı nöqtələr sualların vəziyyətini göstərir; izahdakı adlar backend-in label-idir.
 */
export function GroupCalendar({
  minKey,
  maxKey,
  selected,
  onSelect,
  marks,
  initialKey,
  today = todayKey(),
  showLegend = true,
}: CalendarProps) {
  const theme = useTheme();
  const initial = monthOf(selected ?? initialKey ?? maxKey);
  const [view, setView] = useState(initial);

  const minMonth = monthOf(minKey);
  const maxMonth = monthOf(maxKey);
  const idx = (m: { year: number; month: number }) => m.year * 12 + m.month;
  const canPrev = idx(view) > idx(minMonth);
  const canNext = idx(view) < idx(maxMonth);

  const shift = (delta: number) => {
    const n = idx(view) + delta;
    setView({ year: Math.floor(n / 12), month: n % 12 });
  };

  const firstWeekday = (new Date(view.year, view.month, 1).getDay() + 6) % 7; // həftə Bazar ertəsi başlayır
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  const legend = uniqueStates(Object.values(marks).flat());

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => shift(-1)}
          disabled={!canPrev}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Əvvəlki ay"
          style={{ opacity: canPrev ? 1 : 0.3 }}
        >
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={[styles.month, { color: theme.text }]}>
          {MONTHS[view.month]} {view.year}
        </Text>
        <Pressable
          onPress={() => shift(1)}
          disabled={!canNext}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Növbəti ay"
          style={{ opacity: canNext ? 1 : 0.3 }}
        >
          <Ionicons name="chevron-forward" size={22} color={theme.text} />
        </Pressable>
      </View>

      <View style={styles.week}>
        {WEEKDAYS.map((w) => (
          <Text key={w} style={[styles.weekday, { color: theme.textMuted }]}>
            {w}
          </Text>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={styles.week}>
          {week.map((day, di) => {
            if (day === null) return <View key={di} style={styles.cell} />;
            const key = dateKeyFromParts(view.year, view.month, day);
            const enabled = key >= minKey && key <= maxKey;
            const isSelected = key === selected;
            const states = enabled ? uniqueStates(marks[key] ?? []) : [];
            return (
              <Pressable
                key={di}
                disabled={!enabled}
                onPress={() => onSelect(key)}
                accessibilityRole="button"
                accessibilityState={{ disabled: !enabled, selected: isSelected }}
                accessibilityLabel={`${day} ${MONTHS[view.month]}`}
                style={styles.cell}
              >
                <View
                  style={[
                    styles.day,
                    isSelected && { backgroundColor: theme.primary },
                    !isSelected && key === today && { borderWidth: 1.5, borderColor: theme.accent },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      { color: isSelected ? theme.onPrimary : enabled ? theme.text : theme.textMuted },
                      !enabled && styles.disabled,
                    ]}
                  >
                    {day}
                  </Text>
                </View>
                <View style={styles.dots}>
                  {states.map((s) => (
                    <View key={s.value} style={[styles.dot, { backgroundColor: questionStateColor(theme, s.value) }]} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}

      {showLegend && legend.length > 0 && (
        <View style={styles.legend}>
          {legend.map((l) => (
            <View key={l.value} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: questionStateColor(theme, l.value) }]} />
              <Text style={[styles.legendText, { color: theme.textMuted }]}>{l.label}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xs, marginBottom: spacing.sm },
  month: { fontSize: 16, fontWeight: '800' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', paddingVertical: 6 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 2, minHeight: 46 },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 14.5, fontWeight: '600' },
  disabled: { opacity: 0.35 },
  dots: { flexDirection: 'row', gap: 3, height: 6, marginTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: spacing.lg, marginTop: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontSize: 12 },
});
