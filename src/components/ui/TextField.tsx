import { Ionicons } from '@expo/vector-icons';
import React, { ComponentRef, Ref, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

import { FieldLabel } from './FieldLabel';
import { useKeyboardScroll } from './KeyboardScrollView';

interface Props extends TextInputProps {
  label?: string;
  /** Adın yanındakı sual işarəsinə toxunanda açılan izah */
  help?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  error?: string | null;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

/** Instagram üslublu doldurulmuş input: solda ikon, parol üçün göstər/gizlət düyməsi, altında xəta mətni */
export function TextField({ label, help, icon, error, secureTextEntry, style, ref, ...rest }: Props) {
  const colors = useTheme();
  const onInputFocus = useKeyboardScroll();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const isPassword = !!secureTextEntry;

  const borderColor = error ? colors.danger : focused ? colors.accent : colors.border;

  return (
    <View style={styles.wrapper}>
      {label ? <FieldLabel label={label} help={help} /> : null}
      <View style={[styles.field, { backgroundColor: colors.surfaceAlt, borderColor }]}>
        {icon ? <Ionicons name={icon} size={20} color={colors.textMuted} style={styles.icon} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.accent}
          secureTextEntry={isPassword && hidden}
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={(e) => {
            setFocused(true);
            onInputFocus?.();
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, { color: colors.text }, style]}
          {...rest}
        />
        {isPassword ? (
          <Pressable
            hitSlop={10}
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Şifrəni göstər' : 'Şifrəni gizlət'}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  icon: { marginRight: spacing.sm },
  input: { flex: 1, fontSize: 15.5, paddingVertical: 12 },
  error: { fontSize: 12.5, marginTop: 6, marginLeft: 2 },
});
