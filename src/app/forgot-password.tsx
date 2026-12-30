import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useVerifyForgotPasswordMutation,
} from '@/api/queries';
import { useAuth } from '@/auth/AuthContext';
import { AuthScreen, BrandLogo, Button, TextField, useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { isValidEmail } from '@/utils/validation';

type Step = 'email' | 'otp' | 'password';

/** Kodun təkrar göndərilməsi arası: 1 dəqiqə */
const RESEND_SECONDS = 60;

const COPY: Record<Step, { icon: keyof typeof Ionicons.glyphMap; title: string; subtitle: string }> = {
  email: {
    icon: 'lock-open-outline',
    title: 'Şifrəni bərpa et',
    subtitle: 'Email ünvanınızı daxil edin, sizə 6 rəqəmli kod göndərəcəyik.',
  },
  otp: {
    icon: 'keypad-outline',
    title: 'Kodu daxil edin',
    subtitle: 'Emailinizə göndərilən 6 rəqəmli kodu yazın.',
  },
  password: {
    icon: 'shield-checkmark-outline',
    title: 'Yeni şifrə',
    subtitle: 'Hesabınızı qorumaq üçün yeni şifrə təyin edin.',
  },
};

export default function ForgotPasswordScreen() {
  const colors = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { signInWithTokens } = useAuth();

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  /** forgot-password cavabından gələn istifadəçi id-si: kodun yoxlanması və şifrənin yenilənməsi bununla gedir */
  const [userId, setUserId] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const forgotPassword = useForgotPasswordMutation();
  const verifyCode = useVerifyForgotPasswordMutation();
  const resetPasswordMutation = useResetPasswordMutation();
  const loading = forgotPassword.isPending || verifyCode.isPending || resetPasswordMutation.isPending;
  const [cooldown, setCooldown] = useState(0);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  // "Yenidən göndər" geri sayımı
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const goBack = () => {
    Keyboard.dismiss();
    setFieldError(null);
    if (step === 'password') setStep('otp');
    else if (step === 'otp') setStep('email');
    else router.back();
  };

  const run = async (action: () => Promise<void>) => {
    if (loading) return;
    Keyboard.dismiss();
    try {
      await action();
    } catch {
      // xəta mərkəzi toast ilə göstərilir (queryClient.ts)
    }
  };

  const sendCode = () => {
    const value = email.trim();
    if (!isValidEmail(value)) {
      const msg = value ? 'Email düzgün deyil' : 'Elektron poçt ünvanını daxil edin';
      setFieldError(msg);
      toast.warning(msg);
      return;
    }
    setFieldError(null);
    run(async () => {
      const res = await forgotPassword.mutateAsync(value);
      setUserId(res.userId);
      setOtp('');
      toast.success(res.message || 'Kod emailinizə göndərildi');
      setCooldown(RESEND_SECONDS);
      setStep('otp');
    });
  };

  const resendCode = () => {
    if (cooldown > 0) return;
    run(async () => {
      const res = await forgotPassword.mutateAsync(email);
      setUserId(res.userId);
      toast.success(res.message || 'Yeni kod göndərildi');
      setOtp('');
      setCooldown(RESEND_SECONDS);
    });
  };

  const checkCode = () => {
    if (!/^\d{6}$/.test(otp)) {
      const msg = otp ? 'OTP 6 rəqəm olmalıdır' : 'OTP kodu daxil edin';
      setFieldError(msg);
      toast.warning(msg);
      return;
    }
    setFieldError(null);
    run(async () => {
      const message = await verifyCode.mutateAsync({ id: userId, otp });
      if (message) toast.success(message);
      setStep('password');
    });
  };

  const resetPassword = () => {
    // Portalda olduğu kimi: şifrənin mürəkkəbliyini server yoxlayır, xətası toast ilə göstərilir
    const problem = !newPassword
      ? 'Şifrəni daxil edin'
      : !confirm
        ? 'Şifrəni təsdiqlə'
        : newPassword !== confirm
          ? 'Şifrələr eyni deyil'
          : null;
    if (problem) {
      setFieldError(problem);
      toast.warning(problem);
      return;
    }
    setFieldError(null);
    run(async () => {
      const { tokens, message } = await resetPasswordMutation.mutateAsync({ id: userId, otp, newPassword });
      toast.success(message || 'Şifrə yeniləndi');
      // Portalda olduğu kimi cavabdakı tokenlərlə birbaşa daxil olur; token gəlməyibsə login ekranına qayıdır
      if (tokens) await signInWithTokens(tokens);
      else router.replace('/login');
    });
  };

  const copy = COPY[step];
  const stepIndex = ['email', 'otp', 'password'].indexOf(step);

  return (
    <AuthScreen>
      <Pressable onPress={goBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Geri" style={styles.back}>
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>

      <View style={styles.header}>
        <BrandLogo height={44} />
        <View style={[styles.iconCircle, { borderColor: colors.accent }]}>
          <Ionicons name={copy.icon} size={32} color={colors.title} />
        </View>
        <Text style={[styles.title, { color: colors.title }]}>{copy.title}</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>{copy.subtitle}</Text>
        <View style={styles.dots}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i <= stepIndex ? colors.primary : colors.border }]} />
          ))}
        </View>
      </View>

      {step === 'email' && (
        <>
          <TextField
            icon="mail-outline"
            placeholder="Email"
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              setFieldError(null);
            }}
            error={fieldError}
            keyboardType="email-address"
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={sendCode}
            editable={!loading}
          />
          <Button title="Kod göndər" onPress={sendCode} loading={loading} />
        </>
      )}

      {step === 'otp' && (
        <>
          <TextField
            icon="keypad-outline"
            placeholder="000000"
            value={otp}
            onChangeText={(t) => {
              setOtp(t.replace(/\D/g, '').slice(0, 6));
              setFieldError(null);
            }}
            error={fieldError}
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            style={styles.otpInput}
            returnKeyType="done"
            onSubmitEditing={checkCode}
            editable={!loading}
          />
          <Button title="Təsdiqlə" onPress={checkCode} loading={loading} />
          <Button
            variant="ghost"
            title={cooldown > 0 ? `Yenidən göndər (${cooldown} san)` : 'Yenidən göndər'}
            onPress={resendCode}
            disabled={cooldown > 0 || loading}
            style={styles.resend}
          />
        </>
      )}

      {step === 'password' && (
        <>
          <TextField
            icon="lock-closed-outline"
            placeholder="Yeni şifrə"
            value={newPassword}
            onChangeText={(t) => {
              setNewPassword(t);
              setFieldError(null);
            }}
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
            onChangeText={(t) => {
              setConfirm(t);
              setFieldError(null);
            }}
            error={fieldError}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={resetPassword}
            editable={!loading}
          />
          <Button title="Şifrəni yenilə" onPress={resetPassword} loading={loading} />
        </>
      )}
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', marginBottom: spacing.md, marginLeft: -4 },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  iconCircle: {
    marginTop: spacing.xl,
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
  dots: { flexDirection: 'row', gap: 6, marginTop: spacing.lg },
  dot: { width: 8, height: 8, borderRadius: 4 },
  otpInput: { fontSize: 22, letterSpacing: 8, fontWeight: '700' },
  resend: { marginTop: spacing.sm },
});
