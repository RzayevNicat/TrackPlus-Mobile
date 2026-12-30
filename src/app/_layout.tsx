import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';

import { queryClient, setErrorToast } from '@/api/queryClient';
import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { DropdownHost } from '@/components/manager/Dropdown';
import { ConfirmOutlet, LaunchScreen, ToastProvider, useToast } from '@/components/ui';
import PushRunner from '@/push/PushRunner';
import { useTheme } from '@/theme/useTheme';
// Arxa fon lokasiya tapşırığı modul səviyyəsində təyin olunmalıdır
import '@/tracking/trackingTask';

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <DropdownHost>
            <RootNavigator />
          </DropdownHost>
          <ConfirmOutlet />
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const colors = useTheme();
  const { status, kind, user } = useAuth();
  const signedIn = status === 'authenticated';
  const simaVerified = !!user?.simaVerified;
  const toast = useToast();

  // Backend xətaları mərkəzi olaraq toast ilə göstərilir; uzun mətn daha çox qalır
  useEffect(() => {
    setErrorToast((message) => toast.error(message, { duration: message.length > 80 ? 5500 : undefined }));
    return () => setErrorToast(null);
  }, [toast]);

  const navigationTheme = useMemo(() => {
    const base = colors.isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [colors]);

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="index" />
        {/* Ayarlar girişsiz də açılır (login ekranından) */}
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
        {/* Giriş edilməyibsə yalnız login ekranları əlçatandır */}
        <Stack.Protected guard={status === 'unauthenticated'}>
          <Stack.Screen name="login" />
          <Stack.Screen name="forgot-password" options={{ animation: 'slide_from_right' }} />
        </Stack.Protected>
        {/* Token-də sima_verified false: əvvəlcə SIMA ilə təsdiq */}
        <Stack.Protected guard={signedIn && !simaVerified}>
          <Stack.Screen name="sima" />
        </Stack.Protected>
        {/* User (tokendə permission yoxdur): icazə axını user/_layout.tsx-dədir */}
        <Stack.Protected guard={signedIn && simaVerified && kind === 'user'}>
          <Stack.Screen name="user" />
        </Stack.Protected>
        {/* Moderator (tokendə ən azı bir permission var): icazə istənmir */}
        <Stack.Protected guard={signedIn && simaVerified && kind === 'moderator'}>
          <Stack.Screen name="moderator" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="change-password" options={{ animation: 'slide_from_right' }} />
        </Stack.Protected>
      </Stack>
      {signedIn && simaVerified && <PushRunner />}
      <LaunchScreen visible={status === 'loading'} />
    </ThemeProvider>
  );
}
