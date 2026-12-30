import { type ComponentRef, createContext, use, useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  ScrollView,
  TextInput,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from 'react-native';

/** Sahənin üstündəki ad və altındakı xəta mətni də görünsün deyə saxlanılan boşluq */
const SPACE_ABOVE = 36;
const SPACE_BELOW = 28;

/** TextField fokuslananda onu saxlayan KeyboardScrollView-a xəbər verir */
const KeyboardScrollContext = createContext<(() => void) | null>(null);
export const useKeyboardScroll = () => use(KeyboardScrollContext);
/** Modal öz pəncərəsidir: içindəki sahələr arxadakı ekranı sürüşdürməsin */
export const KeyboardScrollBoundary = ({ children }: { children: React.ReactNode }) => (
  <KeyboardScrollContext value={null}>{children}</KeyboardScrollContext>
);

export function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

/**
 * Forma üçün ScrollView. Android edge-to-edge rejimində klaviatura açılanda görünən sahə kiçilir, amma sürüşmə
 * mövqeyi dəyişmir və yazılan input görünməz qala bilər: burada fokusdakı input görünən hissəyə gətirilir.
 * Kənarında KeyboardAvoidingView (behavior="padding") olmalıdır.
 */
export function KeyboardScrollView({ children, onLayout, onScroll, ...rest }: ScrollViewProps) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const focused = useRef<ReturnType<typeof TextInput.State.currentlyFocusedInput>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reveal = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    const scroll = ref.current;
    const viewport = scroll?.getNativeScrollRef();
    // Fokus başqa pəncərədəki inputa keçibsə bu forma tərpənmir
    if (!input || input !== focused.current || !scroll || !viewport) return;
    viewport.measureInWindow((_x, viewportTop, _w, viewportHeight) => {
      input.measureInWindow((_ix, inputTop, _iw, inputHeight) => {
        const top = inputTop - viewportTop - SPACE_ABOVE;
        const bottom = inputTop - viewportTop + inputHeight + SPACE_BELOW;
        // Yer azdırsa inputun yuxarısı üstünlük təşkil edir
        const delta = top < 0 ? top : Math.min(top, Math.max(0, bottom - viewportHeight));
        if (Math.abs(delta) > 1) scroll.scrollTo({ y: Math.max(0, offset.current + delta), animated: true });
      });
    });
  }, []);

  /** Ölçü dəyişikliyi bitəndən sonra bir dəfə yoxlanılır */
  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(reveal, 120);
  }, [reveal]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', schedule);
    return () => {
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [schedule]);

  const onInputFocus = useCallback(() => {
    focused.current = TextInput.State.currentlyFocusedInput();
    schedule();
  }, [schedule]);

  return (
    <KeyboardScrollContext value={onInputFocus}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        {...rest}
        ref={ref}
        onLayout={(e: LayoutChangeEvent) => {
          schedule();
          onLayout?.(e);
        }}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          offset.current = e.nativeEvent.contentOffset.y;
          onScroll?.(e);
        }}
      >
        {children}
      </ScrollView>
    </KeyboardScrollContext>
  );
}
