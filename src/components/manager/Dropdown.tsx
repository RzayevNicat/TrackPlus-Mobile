import {
  type ComponentRef,
  type ReactNode,
  type RefObject,
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KeyboardScrollBoundary } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { ModalThemeContext, useModalTheme } from '@/theme/useTheme';

export type ViewRef = ComponentRef<typeof View>;
type CloseRef = RefObject<(() => void) | null>;

/** Sahənin DropdownHost daxilindəki yeri */
export interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Host-un pəncərədəki yuxarı kənarı (klaviaturanın yeri pəncərəyə görə verilir) */
  hostY: number;
}

interface Host {
  viewRef: RefObject<ViewRef | null>;
  closeRef: CloseRef;
  setMenu: (menu: ReactNode) => void;
}

/** Sahə ilə siyahı arasındakı məsafə */
const GAP = 6;
const MAX_HEIGHT = 340;
/** Yarım enli sahələrdə (filtrlər) seçimlərin adı sığsın */
const MIN_WIDTH = 240;

const HostContext = createContext<Host | null>(null);

const useHost = (): Host => {
  const host = use(HostContext);
  if (!host) throw new Error('Dropdown DropdownHost daxilində istifadə olunmalıdır');
  return host;
};

/**
 * Seçim siyahıları burada, sahə ilə eyni pəncərədə göstərilir. Ayrıca Modal istifadə olunmur: Android-də onun
 * koordinatları status panelinin hündürlüyü qədər fərqlənə bilir və siyahı sahənin üstünə düşür.
 * Kök ekranda və hər Modal-ın içində bir ədəd olmalıdır.
 */
export function DropdownHost({
  children,
  closeRef,
}: {
  children: ReactNode;
  /** Açıq siyahını bağlayan funksiya: Modal "geri" düyməsini özü tutur */
  closeRef?: CloseRef;
}) {
  const viewRef = useRef<ViewRef>(null);
  const ownCloseRef = useRef<(() => void) | null>(null);
  const [menu, setMenu] = useState<ReactNode>(null);
  const host = useMemo<Host>(() => ({ viewRef, closeRef: closeRef ?? ownCloseRef, setMenu }), [closeRef]);
  return (
    <HostContext value={host}>
      <View ref={viewRef} style={styles.host} collapsable={false}>
        {children}
        {menu}
      </View>
    </HostContext>
  );
}

/** Siyahını açan sahənin yerini host-a nisbətən ölçür */
export function useAnchor(ref: RefObject<ViewRef | null>) {
  const { viewRef } = useHost();
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const pending = useRef<{ remove: () => void } | null>(null);
  useEffect(() => () => pending.current?.remove(), []);

  const measure = useCallback(() => {
    viewRef.current?.measureInWindow((hostX, hostY) => {
      ref.current?.measureInWindow((x, y, width, height) =>
        setAnchor({ x: x - hostX, y: y - hostY, width, height, hostY }),
      );
    });
  }, [ref, viewRef]);

  const open = useCallback(() => {
    if (!Keyboard.isVisible()) return measure();
    // Klaviatura bağlananda forma yerini dəyişir: ölçü ondan sonra götürülür
    pending.current?.remove();
    const sub = Keyboard.addListener('keyboardDidHide', () => {
      sub.remove();
      setTimeout(measure, 100);
    });
    pending.current = sub;
    Keyboard.dismiss();
  }, [measure]);
  const close = useCallback(() => setAnchor(null), []);

  // Siyahıdakı axtarış klaviaturanı açanda modal yuxarı qalxır: siyahı sahənin ardınca getsin
  const isOpen = !!anchor;
  useEffect(() => {
    if (!isOpen) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const remeasure = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, 100);
    };
    const subs = [
      Keyboard.addListener('keyboardDidShow', remeasure),
      Keyboard.addListener('keyboardDidHide', remeasure),
    ];
    return () => {
      clearTimeout(timer);
      subs.forEach((s) => s.remove());
    };
  }, [isOpen, measure]);

  return { anchor, open, close };
}

/** Klaviaturanın yuxarı kənarı (pəncərə koordinatı); bağlıdırsa null */
function useKeyboardTop(): number | null {
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setTop(e.endCoordinates.screenY));
    const hide = Keyboard.addListener('keyboardDidHide', () => setTop(null));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return top;
}

interface MenuProps {
  anchor: Anchor;
  label: string;
  /** Məzmunun təxmini hündürlüyü: altda, yoxsa üstdə açılacağını müəyyən edir */
  contentHeight: number;
  onClose: () => void;
  children: ReactNode;
}

function Menu({ anchor, label, contentHeight, onClose, children }: MenuProps) {
  const theme = useModalTheme();
  // Modalın içində açılan siyahı modalın öz fonundan da seçilməlidir
  const inModal = use(ModalThemeContext);
  const insets = useSafeAreaInsets();
  const keyboardTop = useKeyboardTop();
  const [root, setRoot] = useState<{ width: number; height: number } | null>(null);

  let position = null;
  if (root) {
    const minY = insets.top + spacing.sm;
    const maxY =
      keyboardTop === null
        ? root.height - insets.bottom - spacing.sm
        : Math.min(root.height, keyboardTop - anchor.hostY) - spacing.sm;
    const top = Math.max(minY, anchor.y + anchor.height + GAP);
    // Sahə klaviaturanın altında qalıbsa siyahı klaviaturanın üstündə dayanır
    const bottom = Math.min(maxY, anchor.y - GAP);
    const below = maxY - top;
    const above = bottom - minY;
    const openBelow = below >= Math.min(contentHeight, MAX_HEIGHT) || below >= above;
    const width = Math.min(Math.max(anchor.width, MIN_WIDTH), root.width - 2 * spacing.sm);
    position = {
      width,
      left: Math.min(Math.max(anchor.x, spacing.sm), root.width - spacing.sm - width),
      maxHeight: Math.max(0, Math.min(MAX_HEIGHT, openBelow ? below : above)),
      ...(openBelow ? { top } : { bottom: root.height - bottom }),
    };
  }

  return (
    <View
      style={styles.overlay}
      onLayout={({ nativeEvent: { layout } }) => setRoot({ width: layout.width, height: layout.height })}
      accessibilityViewIsModal
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Bağla" />
      {position && (
        <View
          style={[
            styles.menu,
            { backgroundColor: inModal ? theme.surface : theme.background, borderColor: theme.border },
            position,
          ]}
          accessibilityLabel={label}
        >
          <ModalThemeContext value>
            <KeyboardScrollBoundary>{children}</KeyboardScrollBoundary>
          </ModalThemeContext>
        </View>
      )}
    </View>
  );
}

/** Sahənin altında (yer azdırsa üstündə) açılan siyahı. Yalnız açıq olanda render edin. */
export function Dropdown(props: MenuProps) {
  const { setMenu, closeRef } = useHost();
  const { onClose } = props;

  useLayoutEffect(() => setMenu(<Menu {...props} />));
  useLayoutEffect(() => () => setMenu(null), [setMenu]);

  useEffect(() => {
    closeRef.current = onClose;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => {
      closeRef.current = null;
      back.remove();
    };
  }, [closeRef, onClose]);
  return null;
}

const styles = StyleSheet.create({
  host: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, zIndex: 100, elevation: 100 },
  menu: {
    position: 'absolute',
    borderWidth: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.18)',
  },
});
