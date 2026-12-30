import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

/** Ayarlar sətirlərinin çərçivəsi; başlıq istəyə bağlıdır */
export function SettingsSection({ title, children }: { title?: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      {!!title && <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>{title}</Text>}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>{children}</View>
    </View>
  );
}

/** İkon + ad + sağda idarəetmə elementi. `onPress` verilibsə sətir düymədir və sağda ox göstərilir. */
export function SettingsRow({
  icon,
  label,
  right,
  onPress,
  divider,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  right?: ReactNode;
  onPress?: () => void;
  /** Üstdən ayırıcı xətt (bölmənin ilk sətrindən başqa hamısında) */
  divider?: boolean;
}) {
  const theme = useTheme();
  const rowStyle = [styles.row, divider && { borderTopWidth: 1, borderColor: theme.border }];
  const content = (
    <>
      <Ionicons name={icon} size={20} color={theme.accent} />
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      {right}
      {onPress && <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />}
    </>
  );
  if (!onPress) return <View style={rowStyle}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [rowStyle, { opacity: pressed ? 0.7 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionTitle: { fontSize: 13.5, fontWeight: '700', marginLeft: spacing.xs },
  card: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingHorizontal: spacing.lg },
  label: { flex: 1, fontSize: 15, fontWeight: '600' },
});
