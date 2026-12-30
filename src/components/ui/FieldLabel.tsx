import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

/** Sahənin adı; `help` verilibsə yanında sual işarəsi olur, toxunanda izah altında açılır və bağlanır */
export function FieldLabel({ label, help }: { label: string; help?: string }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>
        {!!help && (
          <Pressable
            onPress={() => setOpen((o) => !o)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={`${label}: izah`}
            accessibilityState={{ expanded: open }}
          >
            <Ionicons name="help-circle" size={15} color={palette.primary} />
          </Pressable>
        )}
      </View>
      {open && !!help && (
        <Text style={[styles.help, { color: theme.text }]} accessibilityLiveRegion="polite">
          {help}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  label: { flexShrink: 1, fontSize: 13, fontWeight: '600' },
  help: { fontSize: 12.5, lineHeight: 18, marginTop: spacing.xs },
});
