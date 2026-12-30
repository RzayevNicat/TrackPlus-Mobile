import { Ionicons } from '@expo/vector-icons';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastOptions {
  type?: ToastType;
  /** ms; default 3200 */
  duration?: number;
}

interface ToastApi {
  show: (message: string, options?: ToastOptions) => void;
  success: (message: string, options?: Omit<ToastOptions, 'type'>) => void;
  error: (message: string, options?: Omit<ToastOptions, 'type'>) => void;
  info: (message: string, options?: Omit<ToastOptions, 'type'>) => void;
  warning: (message: string, options?: Omit<ToastOptions, 'type'>) => void;
  hide: () => void;
}

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

/**
 * Ekranın yuxarısında qısa bildiriş (toast).
 * const toast = useToast(); toast.success('...'); toast.error('...'); toast.warning('...'); toast.info('...')
 */
const ToastContext = createContext<ToastApi | null>(null);
const ToastViewContext = createContext<React.ReactNode>(null);

const ICONS: Record<ToastType, keyof typeof Ionicons.glyphMap> = {
  success: 'checkmark-circle',
  error: 'close-circle',
  info: 'information-circle',
  warning: 'warning',
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const [item, setItem] = useState<ToastItem | null>(null);
  const progress = useRef(new Animated.Value(0)).current; // 0 = gizli, 1 = görünür
  const dragY = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef = useRef(0);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const hide = useCallback(() => {
    clearTimer();
    const id = idRef.current;
    Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: true }).start(({ finished }) => {
      if (finished && idRef.current === id) setItem(null);
    });
  }, [progress]);

  const show = useCallback(
    (message: string, options: ToastOptions = {}) => {
      clearTimer();
      idRef.current += 1;
      dragY.setValue(0);
      setItem({ id: idRef.current, message, type: options.type ?? 'info' });
      progress.setValue(0);
      Animated.spring(progress, { toValue: 1, useNativeDriver: true, damping: 16, stiffness: 180, mass: 0.8 }).start();
      timer.current = setTimeout(hide, options.duration ?? 3200);
    },
    [dragY, hide, progress],
  );

  useEffect(() => clearTimer, []);

  // Yuxarı sürüşdürərək bağlama
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy < -6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => dragY.setValue(Math.min(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy < -24 || g.vy < -0.6) hide();
          else Animated.spring(dragY, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [dragY, hide],
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      hide,
      success: (m, o) => show(m, { ...o, type: 'success' }),
      error: (m, o) => show(m, { ...o, type: 'error' }),
      info: (m, o) => show(m, { ...o, type: 'info' }),
      warning: (m, o) => show(m, { ...o, type: 'warning' }),
    }),
    [show, hide],
  );

  const tint = item
    ? { success: colors.success, error: colors.danger, info: colors.info, warning: colors.warning }[item.type]
    : colors.info;

  const translateY = Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [-90, 0] }), dragY);

  const view = item ? (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + spacing.sm }]}>
      <Animated.View
        {...pan.panHandlers}
        style={{ opacity: progress, transform: [{ translateY }] }}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
      >
        <Pressable
          onPress={hide}
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: `${tint}22` }]}>
            <Ionicons name={ICONS[item.type]} size={22} color={tint} />
          </View>
          <Text style={[styles.message, { color: colors.text }]}>{item.message}</Text>
        </Pressable>
      </Animated.View>
    </View>
  ) : null;

  return (
    <ToastContext.Provider value={api}>
      <ToastViewContext.Provider value={view}>
        {children}
        {view}
      </ToastViewContext.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast ToastProvider daxilində istifadə olunmalıdır');
  return ctx;
}

/** Modal kök görünüşün üstündə açılır: toast orada da görünsün deyə Modal-ın içində render edilir */
export function ToastOutlet() {
  return <>{useContext(ToastViewContext)}</>;
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: spacing.lg, right: spacing.lg, zIndex: 9999, elevation: 9999 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  iconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  message: { flex: 1, fontSize: 14.5, lineHeight: 20, fontWeight: '500' },
});
