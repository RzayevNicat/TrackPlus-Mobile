import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePermissions } from '@/permissions/permissionContext';
import { locationGranted } from '@/permissions/permissions';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

/** Lokasiya icazəsindən imtina etmiş işçiyə daimi xəbərdarlıq. İcazə varsa heç nə göstərmir. */
export function LocationOffBanner() {
  const theme = useTheme();
  const permissions = usePermissions();
  if (!permissions?.status || locationGranted(permissions.status)) return null;

  return (
    <View style={[styles.box, { backgroundColor: `${theme.status.warning}1F`, borderColor: theme.status.warning }]}>
      <Ionicons name="warning-outline" size={20} color={theme.status.warning} />
      <View style={styles.body}>
        <Text style={[styles.text, { color: theme.text }]}>
          {permissions.status.foreground.granted
            ? 'Tətbiq bağlı olanda lokasiyanız göndərilmir.'
            : 'Lokasiya izləmə işləmir: icazə verilməyib.'}
        </Text>
        <Pressable onPress={permissions.askLocation} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.action, { color: theme.isDark ? theme.accent : theme.primary }]}>İcazə ver</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  body: { flex: 1, gap: spacing.xs },
  text: { fontSize: 14 },
  action: { fontSize: 14, fontWeight: '700' },
});
