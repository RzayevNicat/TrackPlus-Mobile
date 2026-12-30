import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { MyGroupQuestionItemDTO } from '@/api/questions';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { enumText } from '@/utils/enumItem';
import { formatDateTime } from '@/utils/format';

import { StatusBadge, questionStateColor } from './StatusBadge';

/** Bir sual: mətn, tezlik, son tarix, vəziyyət və (varsa) cavab */
export function QuestionRow({
  question,
  compact,
  footer,
}: {
  question: MyGroupQuestionItemDTO;
  compact?: boolean;
  /** Sualın altında göstərilən əlavə məzmun (məs. cavab forması) */
  footer?: ReactNode;
}) {
  const theme = useTheme();
  const accent = questionStateColor(theme, question.state?.value);
  const frequency =
    typeof question.frequency === 'string' ? question.frequency : enumText(question.frequency ?? undefined);

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: compact ? theme.surfaceMuted : theme.surface, borderColor: theme.border },
        compact && styles.compact,
      ]}
    >
      <View style={[styles.bar, { backgroundColor: accent }]} />
      <View style={styles.body}>
        <View style={styles.top}>
          <Text style={[styles.question, { color: theme.text }]}>{question.questionText}</Text>
          <View style={styles.badges}>
            <StatusBadge item={question.state} color={accent} />
            {question.isLate && (
              <View style={[styles.late, { backgroundColor: `${theme.warning}1F` }]}>
                <Text style={[styles.lateText, { color: theme.warning }]}>Gec</Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.meta}>
          <Ionicons name="time-outline" size={14} color={theme.textMuted} />
          <Text style={[styles.metaText, { color: theme.textMuted }]}>{formatDateTime(question.dueDate)}</Text>
          {!!frequency && (
            <>
              <Text style={[styles.metaText, { color: theme.textMuted }]}>·</Text>
              <Text style={[styles.metaText, { color: theme.textMuted }]}>{frequency}</Text>
            </>
          )}
        </View>
        {!!question.answerText && (
          <View style={[styles.answer, { backgroundColor: theme.brandSoft }]}>
            <Text style={[styles.answerText, { color: theme.text }]}>{question.answerText}</Text>
            {!!question.answeredAt && (
              <Text style={[styles.answerMeta, { color: theme.textMuted }]}>
                Cavab: {formatDateTime(question.answeredAt)}
              </Text>
            )}
          </View>
        )}
        {footer}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  compact: { borderWidth: 0 },
  bar: { width: 4 },
  body: { flex: 1, padding: spacing.md, gap: spacing.sm },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm },
  question: { flex: 1, fontSize: 14.5, fontWeight: '600', lineHeight: 20 },
  badges: { alignItems: 'flex-end', gap: 4 },
  late: { alignSelf: 'flex-end', borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 3 },
  lateText: { fontSize: 12, fontWeight: '700' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  metaText: { fontSize: 12.5 },
  answer: { borderRadius: radius.sm, padding: spacing.sm, gap: 2 },
  answerText: { fontSize: 13.5, lineHeight: 19 },
  answerMeta: { fontSize: 11.5 },
});
