import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ShiftBody } from '@/api/manager/types';
import { FieldLabel, TextField } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { hourMinute, isOvernight, validateShift, type ShiftDTO } from '@/utils/shift';

import { maskTime } from './DateField';

/** İş saatı sahəsinin vəziyyəti; `shift` boş və ya səhv sahədə null-dur */
export const useShiftInput = (initial: ShiftDTO | null | undefined, isRequired = false) => {
  const [start, setStart] = useState(() => hourMinute(initial?.start) ?? '');
  const [end, setEnd] = useState(() => hourMinute(initial?.end) ?? '');
  const error = !start && !end && !isRequired ? null : validateShift(start, end);
  const shift: ShiftBody | null = start && end && !error ? { start, end } : null;
  return { shift, error, field: { start, end, shift, onChangeStart: setStart, onChangeEnd: setEnd } };
};

/** İş saatı: başlama və bitmə ("HH:mm"). Bitmə başlamadan tez ola bilər (gecə növbəsi), saatlar sıraya salınmır. */
export function ShiftField({
  start,
  end,
  shift,
  onChangeStart,
  onChangeEnd,
  help,
  error,
}: ReturnType<typeof useShiftInput>['field'] & { help: string; error?: string | null }) {
  const theme = useTheme();
  return (
    <View style={styles.wrapper}>
      <FieldLabel label="İş saatı" help={help} />
      <View style={styles.row}>
        <View style={styles.time}>
          <TextField
            value={start}
            onChangeText={(t) => onChangeStart(maskTime(t))}
            placeholder="Başlama"
            accessibilityLabel="İş saatının başlaması, HH:mm"
            keyboardType="number-pad"
            maxLength={5}
          />
        </View>
        <Text style={[styles.dash, { color: theme.textMuted }]}>–</Text>
        <View style={styles.time}>
          <TextField
            value={end}
            onChangeText={(t) => onChangeEnd(maskTime(t))}
            placeholder="Bitmə"
            accessibilityLabel="İş saatının bitməsi, HH:mm"
            keyboardType="number-pad"
            maxLength={5}
          />
        </View>
      </View>
      {shift && isOvernight(shift) && (
        <Text style={[styles.text, { color: theme.textMuted }]}>
          Gecə növbəsi — bitmə vaxtı ertəsi gün {shift.end}.
        </Text>
      )}
      {!!error && <Text style={[styles.text, { color: theme.danger }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  // TextField-in öz alt boşluğu sahənin boşluğu ilə toplanmasın
  row: { flexDirection: 'row', gap: spacing.sm, marginBottom: -spacing.md },
  time: { flex: 1 },
  dash: { fontSize: 16, lineHeight: 50 },
  text: { fontSize: 12.5, marginTop: 6, marginLeft: 2 },
});
