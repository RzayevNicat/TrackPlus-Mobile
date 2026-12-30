import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius } from '@/theme/colors';
import { setThemeMode } from '@/theme/themeMode';
import { useTheme } from '@/theme/useTheme';

/** Günəş / ay açarı: açıq və tünd tema arasında keçir */
export function ThemeSetting() {
  const theme = useTheme();
  const { isDark } = theme;
  const active = { backgroundColor: theme.primary };
  return (
    <Pressable
      onPress={() => setThemeMode(isDark ? 'light' : 'dark')}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel="Tünd tema"
      accessibilityState={{ checked: isDark }}
      style={[styles.track, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}
    >
      <View style={[styles.icon, !isDark && active]}>
        <Ionicons name="sunny" size={18} color={isDark ? theme.textMuted : theme.onPrimary} />
      </View>
      <View style={[styles.icon, isDark && active]}>
        <Ionicons name="moon" size={16} color={isDark ? theme.onPrimary : theme.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.pill, padding: 3 },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
