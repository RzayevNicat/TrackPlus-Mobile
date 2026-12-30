import { StyleSheet, Text, View } from 'react-native';

import { QuestionState, type EnumItemDTO, type QuestionStateValue } from '@/api/questions';
import { radius, spacing, type Theme } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { enumKey, enumLabel } from '@/utils/enumItem';

type Kind = 'phase' | 'status';

/** Sual vəziyyətinin rəngi: status dəyərinə görədir (ad backend-in label-idir) */
export const questionStateColor = (theme: Theme, value?: QuestionStateValue): string => {
  switch (value) {
    case QuestionState.Pending:
      return theme.warning;
    case QuestionState.Answered:
      return theme.success;
    case QuestionState.Missed:
      return theme.danger;
    default:
      return theme.status.neutral;
  }
};

/** Enum açarına görə rəng: palitradakı status rəngləri istifadə olunur */
const toneColor = (theme: Theme, kind: Kind | undefined, key: string): string => {
  if (kind === 'status') {
    if (key === 'activated') return theme.success;
    if (key === 'deactivated') return theme.warning;
  } else {
    if (key === 'current') return theme.primary;
    if (key === 'upcoming') return theme.info;
    if (key === 'past') return theme.status.neutral;
  }
  return theme.status.neutral;
};

export function StatusBadge({
  item,
  kind,
  onDark,
  tone,
  color: fixedColor,
}: {
  item?: EnumItemDTO | null;
  kind?: Kind;
  onDark?: boolean;
  /** Rəng və mətn üçün hazır açar (məs. qrupun statusu); verilməzsə enum-dan götürülür */
  tone?: string;
  /** Hazır rəng (məs. sual vəziyyəti); verilməzsə açara görə seçilir */
  color?: string;
}) {
  const theme = useTheme();
  const label = tone ? enumLabel({ key: tone }) : enumLabel(item);
  if (!label) return null;
  const color = onDark ? theme.onPrimary : (fixedColor ?? toneColor(theme, kind, tone ?? enumKey(item)));
  return (
    <View style={[styles.badge, { backgroundColor: onDark ? 'rgba(255,255,255,0.22)' : `${color}1F` }]}>
      <Text style={[styles.text, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 3 },
  text: { fontSize: 12, fontWeight: '700' },
});
