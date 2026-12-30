import { Ionicons } from '@expo/vector-icons';
import { useEffect, useId, useSyncExternalStore } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { radius, spacing } from '@/theme/colors';
import { ModalThemeContext, useModalTheme } from '@/theme/useTheme';

import { Button } from './Button';

interface Options {
  /** Təsdiq düyməsinin mətni */
  confirm?: string;
  /** İmtina düyməsinin mətni */
  cancel?: string;
  /** Geri qaytarıla bilən əməliyyatda false: təsdiq düyməsi qırmızı olmur */
  destructive?: boolean;
}

interface Request extends Required<Options> {
  title: string;
  message: string;
  onConfirm: () => void;
}

interface State {
  request: Request | null;
  /** Açıq pəncərələrdəki ConfirmOutlet-lər, sonuncusu ən üstdədir */
  outlets: string[];
}

let state: State = { request: null, outlets: [] };
const listeners = new Set<() => void>();
const update = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getState = () => state;

/** Təsdiq pəncərəsi (sistemin Alert-i əvəzinə): çıxış, silmə, qrupu bitirmə və s. */
export function confirmAction(title: string, message: string, onConfirm: () => void, options: Options = {}): void {
  update({ request: { title, message, onConfirm, confirm: 'Bəli', cancel: 'Xeyr', destructive: true, ...options } });
}

const close = () => update({ request: null });

/** Cəld iki toxunuşda əməliyyat bir dəfə icra olunur */
const accept = (request: Request) => {
  if (state.request !== request) return;
  close();
  request.onConfirm();
};

/**
 * Təsdiq pəncərəsinin göstərildiyi yer. Kökdə və hər Modal-ın içində bir ədəd olmalıdır:
 * iOS-da açıq Modal-ın üstündə yalnız onun içindəki Modal açıla bilir.
 */
export function ConfirmOutlet() {
  const id = useId();
  const { request, outlets } = useSyncExternalStore(subscribe, getState, getState);
  useEffect(() => {
    update({ outlets: [...state.outlets, id] });
    return () => update({ outlets: state.outlets.filter((o) => o !== id) });
  }, [id]);
  return request && outlets.at(-1) === id ? <Dialog request={request} /> : null;
}

function Dialog({ request }: { request: Request }) {
  const theme = useModalTheme();
  const tint = request.destructive ? theme.danger : theme.title;
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <ModalThemeContext value>
        <View style={styles.root}>
          <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Bağla" />
          <View
            style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}
            accessibilityViewIsModal
            accessibilityRole="alert"
          >
            <View style={[styles.icon, { backgroundColor: `${tint}22` }]}>
              <Ionicons name={request.destructive ? 'alert' : 'help'} size={26} color={tint} />
            </View>
            <Text style={[styles.title, { color: theme.text }]}>{request.title}</Text>
            <ScrollView style={styles.body}>
              <Text style={[styles.message, { color: theme.textMuted }]}>{request.message}</Text>
            </ScrollView>
            <View style={styles.actions}>
              <Button title={request.cancel} variant="secondary" onPress={close} style={styles.action} />
              <Button
                title={request.confirm}
                variant={request.destructive ? 'danger' : 'primary'}
                onPress={() => accept(request)}
                style={styles.action}
              />
            </View>
          </View>
        </View>
      </ModalThemeContext>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(4, 20, 22, 0.45)' },
  card: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '85%',
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.xl,
    boxShadow: '0 8px 28px rgba(0, 0, 0, 0.22)',
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  body: { flexGrow: 0, flexShrink: 1, marginTop: spacing.sm },
  message: { fontSize: 15, lineHeight: 21, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  action: { flex: 1 },
});
