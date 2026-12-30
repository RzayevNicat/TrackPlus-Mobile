import { Image, StyleSheet } from 'react-native';

/** TrackPlus nişanı (kvadrat loqo) */
export function BrandMark({ size = 72 }: { size?: number }) {
  return (
    <Image
      source={require('@/assets/logo-mark.png')}
      style={[styles.mark, { width: size, height: size }]}
      resizeMode="contain"
      accessibilityLabel="TrackPlus"
    />
  );
}

const styles = StyleSheet.create({
  mark: { alignSelf: 'center' },
});
