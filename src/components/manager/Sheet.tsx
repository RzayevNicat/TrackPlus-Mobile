import { Ionicons } from '@expo/vector-icons';
import { type ReactNode, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ConfirmOutlet, KeyboardScrollView, ToastOutlet, useKeyboardVisible } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { ModalThemeContext, useModalTheme } from '@/theme/useTheme';

import { DropdownHost } from './Dropdown';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Toast itəndən sonra da görünən xəta mətni */
  error?: string | null;
  submit?: { title: string; onPress: () => void; loading?: boolean; disabled?: boolean };
}

/** Ekranın bu hissəsindən hündür pəncərə aşağıdan açılır, kiçiyi isə ortada göstərilir */
const TALL_RATIO = 0.7;

/** Forma pəncərəsi: məzmun azdırsa ortada, çoxdursa aşağıdan açılır. Yalnız açıq olanda render edin: forma hər dəfə təmiz başlayır. */
export function Sheet({ title, onClose, children, error, submit }: Props) {
  const theme = useModalTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const { height: windowHeight } = useWindowDimensions();
  // Bir dəfə hündür olan pəncərə aşağıda qalır: klaviatura açılıb onu kiçildəndə yerini dəyişməsin
  const [tall, setTall] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const [settled, setSettled] = useState(false);
  const started = useRef(false);
  const closeDropdown = useRef<(() => void) | null>(null);

  const onLayout = (e: LayoutChangeEvent) => {
    if (e.nativeEvent.layout.height > windowHeight * TALL_RATIO) setTall(true);
    // Yeri bilinənə qədər pəncərə görünmür
    if (started.current) return;
    started.current = true;
    Animated.timing(progress, { toValue: 1, duration: 220, useNativeDriver: true }).start(() => setSettled(true));
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => (closeDropdown.current ?? onClose)()}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <ModalThemeContext value>
        <DropdownHost closeRef={closeDropdown}>
          <KeyboardAvoidingView behavior="padding" style={[styles.root, tall ? styles.rootTall : styles.rootCompact]}>
            <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Bağla" />
            <Animated.View
              onLayout={onLayout}
              style={[
                styles.sheet,
                { backgroundColor: theme.background, borderColor: theme.border, opacity: progress },
                tall
                  ? [
                      styles.sheetTall,
                      {
                        // Klaviatura açıqdırsa naviqasiya panelinin yeri onun altındadır
                        paddingBottom: (keyboardVisible ? 0 : insets.bottom) + spacing.lg,
                        // Sürüşmə bitəndən sonra götürülür: içindəki sahələrin yeri dəqiq ölçülsün
                        transform: settled
                          ? []
                          : [
                              { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [windowHeight, 0] }) },
                            ],
                      },
                    ]
                  : [styles.sheetCompact, { marginVertical: insets.top + spacing.sm }],
              ]}
              accessibilityViewIsModal
            >
              <View style={styles.header}>
                <Text style={[styles.title, { color: theme.title }]} numberOfLines={2}>
                  {title}
                </Text>
                <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Bağla">
                  <Ionicons name="close" size={24} color={theme.textMuted} />
                </Pressable>
              </View>
              <KeyboardScrollView contentContainerStyle={styles.content} style={styles.shrink}>
                {children}
              </KeyboardScrollView>
              {!!error && <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>}
              {submit && (
                <Button
                  title={submit.title}
                  onPress={submit.onPress}
                  loading={submit.loading}
                  disabled={submit.disabled}
                  style={styles.submit}
                />
              )}
            </Animated.View>
          </KeyboardAvoidingView>
        </DropdownHost>
      </ModalThemeContext>
      <ConfirmOutlet />
      <ToastOutlet />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  rootTall: { justifyContent: 'flex-end' },
  rootCompact: { justifyContent: 'center', alignItems: 'center' },
  // Arxa fon qaraldılmır, yalnız kənara toxunanda pəncərəni bağlayır
  backdrop: StyleSheet.absoluteFill,
  sheet: {
    maxHeight: '90%',
    flexShrink: 1,
    borderWidth: 1,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.lg,
  },
  sheetTall: { borderBottomWidth: 0 },
  sheetCompact: {
    width: '92%',
    maxWidth: 480,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    paddingBottom: spacing.lg,
    boxShadow: '0 8px 28px rgba(0, 0, 0, 0.22)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  title: { flex: 1, fontSize: 19, fontWeight: '800' },
  shrink: { flexShrink: 1 },
  content: { paddingHorizontal: spacing.lg },
  error: { fontSize: 14, textAlign: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  submit: { marginHorizontal: spacing.lg, marginTop: spacing.md },
});
