import { Image, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/useTheme';

/** logo-full-*.png fayllarının en/hündürlük nisbəti */
const RATIO = 1200 / 320;

/** TrackPlus tam loqosu (nişan + yazı). Tünd temada yazı açıq rənglidir. */
export function BrandLogo({ height = 56 }: { height?: number }) {
  const { isDark } = useTheme();
  return (
    <Image
      source={isDark ? require('@/assets/logo-full-dark.png') : require('@/assets/logo-full-light.png')}
      style={[styles.logo, { height, width: height * RATIO }]}
      resizeMode="contain"
      accessibilityLabel="TrackPlus"
    />
  );
}

const styles = StyleSheet.create({
  logo: { alignSelf: 'center' },
});
