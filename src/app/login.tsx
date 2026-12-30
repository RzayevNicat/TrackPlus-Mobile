import { useRouter } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useSignInMutation } from '@/api/queries';
import { IconButton } from '@/components/manager/common';
import { AuthScreen, BrandLogo, Button, TextField, useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { isValidEmail } from '@/utils/validation';

type FieldErrors = { email?: string; password?: string };

export default function LoginScreen() {
  const colors = useTheme();
  const router = useRouter();
  const toast = useToast();
  const signIn = useSignInMutation();

  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const loading = signIn.isPending;

  const submit = async () => {
    if (loading) return;
    Keyboard.dismiss();

    const next: FieldErrors = {};
    if (!email.trim()) next.email = 'Email daxil edin';
    else if (!isValidEmail(email)) next.email = 'Email düzgün formatda deyil (məs. ad@example.com)';
    if (!password) next.password = 'Şifrə daxil edin';
    setErrors(next);

    const firstError = next.email ?? next.password;
    if (firstError) {
      toast.warning(firstError);
      return;
    }

    try {
      const user = await signIn.mutateAsync({ email: email.trim().toLowerCase(), password });
      const firstName = user.name ? user.name.split(' ')[0] : '';
      toast.success(firstName ? `Xoş gəlmisiniz, ${firstName}` : 'Xoş gəlmisiniz');
    } catch {
      // Yanlış email/şifrə, deaktiv hesab və s.: server mesajı mərkəzi toast ilə göstərilir (queryClient.ts)
    }
  };

  return (
    <AuthScreen
      topRight={<IconButton icon="settings-outline" label="Ayarlar" onPress={() => router.push('/settings')} />}
    >
      <View style={styles.header}>
        <BrandLogo />
        <Text style={[styles.title, { color: colors.title }]}>Giriş</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>Hesabınıza daxil olun</Text>
      </View>

      <TextField
        icon="mail-outline"
        placeholder="Email"
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          if (errors.email) setErrors((er) => ({ ...er, email: undefined }));
        }}
        error={errors.email}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        editable={!loading}
      />
      <TextField
        ref={passwordRef}
        icon="lock-closed-outline"
        placeholder="Şifrə"
        value={password}
        onChangeText={(t) => {
          setPassword(t);
          if (errors.password) setErrors((er) => ({ ...er, password: undefined }));
        }}
        error={errors.password}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        editable={!loading}
      />

      <Pressable
        onPress={() => router.push('/forgot-password')}
        hitSlop={8}
        style={styles.forgot}
        accessibilityRole="link"
      >
        <Text style={[styles.forgotText, { color: colors.link }]}>Şifrəni unutdum?</Text>
      </Pressable>

      <Button title="Daxil ol" onPress={submit} loading={loading} />

      <Text style={[styles.footer, { color: colors.textMuted }]}>
        Hesab admin tərəfindən yaradılır. Giriş məlumatlarınız yoxdursa, rəhbərliklə əlaqə saxlayın.
      </Text>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', marginBottom: spacing.xxl },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5, marginTop: spacing.lg },
  subtitle: { fontSize: 15, marginTop: spacing.xs },
  forgot: { alignSelf: 'flex-end', marginBottom: spacing.lg, marginTop: spacing.xs },
  forgotText: { fontSize: 14, fontWeight: '600' },
  footer: { fontSize: 12.5, lineHeight: 18, textAlign: 'center', marginTop: spacing.xl },
});
