import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, View } from 'react-native';

import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { BrandMark } from './BrandMark';

/**
 * Tətbiq açılanda (tema oxunana və sessiya yoxlanana qədər) göstərilən ekran: loqo + loader.
 * `visible` false olanda yumşaq solub yox olur.
 */
export function LaunchScreen({ visible }: { visible: boolean }) {
  const colors = useTheme();
  const opacity = useRef(new Animated.Value(1)).current;
  const [mounted, setMounted] = useState(true);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      opacity.setValue(1);
      return;
    }
    Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setMounted(false));
  }, [visible, opacity]);

  if (!mounted) return null;

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[styles.root, { backgroundColor: colors.background, opacity }]}
      accessibilityLabel="Yüklənir"
    >
      <View style={styles.center}>
        {/* Native splash-dakı loqo ilə eyni ölçü (app.json, imageWidth): keçid hiss olunmur */}
        <BrandMark size={120} />
        <ActivityIndicator size="large" color={colors.accent} style={styles.loader} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loader: { marginTop: spacing.xxl },
});
