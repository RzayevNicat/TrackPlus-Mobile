import React from 'react';
import { Keyboard, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

import { KeyboardScrollView } from './KeyboardScrollView';

/** Giriş ekranları üçün ümumi qabıq: safe area, klaviatura, scroll */
export function AuthScreen({ children, topRight }: { children: React.ReactNode; topRight?: React.ReactNode }) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior="padding"
    >
      <KeyboardScrollView
        onScrollBeginDrag={Keyboard.dismiss}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        <View style={styles.inner}>{children}</View>
      </KeyboardScrollView>
      {topRight && <View style={[styles.topRight, { top: insets.top + spacing.sm }]}>{topRight}</View>}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.xl },
  topRight: { position: 'absolute', right: spacing.lg },
  inner: { width: '100%', maxWidth: 420, alignSelf: 'center' },
});
