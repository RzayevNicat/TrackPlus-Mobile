import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { validatePassword } from '@/api/auth';
import { useChangePasswordMutation } from '@/api/queries';
import { AuthScreen, Button, TextField, useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

export default function ChangePasswordScreen() {
  const colors = useTheme();
  const router = useRouter();
  const toast = useToast();
  const changePassword = useChangePasswordMutation();

  const newRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const loading = changePassword.isPending;

  const submit = async () => {
    if (loading) return;
    Keyboard.dismiss();
    const problem = !current
      ? 'Hazırkı şifrəni daxil edin'
      : (validatePassword(next) ??
        (next !== confirm
          ? 'Şifrələr eyni deyil'
          : next === current
            ? 'Yeni şifrə köhnəsi ilə eyni olmamalıdır'
            : null));
    if (problem) {
      setError(problem);
      toast.warning(problem);
      return;
    }
    setError(null);
    try {
      const message = await changePassword.mutateAsync({ currentPassword: current, newPassword: next });
      toast.success(message || 'Şifrə dəyişdirildi');
      router.back();
    } catch {
      // xəta mərkəzi toast ilə göstərilir (queryClient.ts)
    }
  };

  const clear = (setter: (v: string) => void) => (t: string) => {
    setter(t);
    setError(null);
  };

  return (
    <AuthScreen>
      <Pressable
        onPress={() => router.back()}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Geri"
        style={styles.back}
      >
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>

      <View style={styles.header}>
        <View style={[styles.iconCircle, { borderColor: colors.accent }]}>
          <Ionicons name="key-outline" size={32} color={colors.title} />
        </View>
        <Text style={[styles.title, { color: colors.title }]}>Şifrəni dəyiş</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Yeni şifrə ən azı 8 simvol, bir hərf və bir rəqəm olmalıdır.
        </Text>
      </View>

      <TextField
        icon="lock-closed-outline"
        placeholder="Hazırkı şifrə"
        value={current}
        onChangeText={clear(setCurrent)}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="next"
        onSubmitEditing={() => newRef.current?.focus()}
        editable={!loading}
      />
      <TextField
        ref={newRef}
        icon="lock-closed-outline"
        placeholder="Yeni şifrə"
        value={next}
        onChangeText={clear(setNext)}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        editable={!loading}
      />
      <TextField
        ref={confirmRef}
        icon="lock-closed-outline"
        placeholder="Yeni şifrə (təkrar)"
        value={confirm}
        onChangeText={clear(setConfirm)}
        error={error}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!loading}
      />
      <Button title="Şifrəni dəyiş" onPress={submit} loading={loading} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', marginBottom: spacing.md, marginLeft: -4 },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4, textAlign: 'center' },
  subtitle: { fontSize: 14.5, lineHeight: 20, textAlign: 'center', marginTop: spacing.sm },
});
