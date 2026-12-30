/**
 * Bütün API sorğuları üçün TanStack Query hook-ları.
 * Transport olaraq axios client (token yenilənməsi daxil) istifadə olunur.
 */
import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/auth/AuthContext';

import { authService } from './auth';
import { ApiError } from './errors';
import { queryKeys } from './queryClient';
import { SIMA_ALREADY_VERIFIED_CODE, simaService } from './sima';

/* ------------------------------- Giriş / çıxış ------------------------------ */

/** POST /corporate/sign-in: uğurlu olarsa sessiya açılır və istifadəçi qaytarılır */
export const useSignInMutation = () => {
  const { login } = useAuth();
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => login(email, password),
  });
};

/** POST /logout: serverdə uğursuz olsa belə cihazdakı sessiya silinir */
export const useLogoutMutation = () => {
  const { logout } = useAuth();
  return useMutation({ mutationFn: () => logout() });
};

/** POST /change-password: server mesajını qaytarır */
export const useChangePasswordMutation = () => {
  const { changePassword } = useAuth();
  return useMutation({
    mutationFn: ({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }) =>
      changePassword(currentPassword, newPassword),
  });
};

/* ------------------------------- Şifrə bərpası ------------------------------ */

export const useForgotPasswordMutation = () =>
  useMutation({ mutationFn: (email: string) => authService.forgotPassword(email) });

export const useVerifyForgotPasswordMutation = () =>
  useMutation({
    mutationFn: ({ id, otp }: { id: string; otp: string }) => authService.verifyForgotPassword(id, otp),
  });

export const useResetPasswordMutation = () =>
  useMutation({
    mutationFn: ({ id, otp, newPassword }: { id: string; otp: string; newPassword: string }) =>
      authService.resetPassword(id, otp, newPassword),
  });

/* ----------------------------------- SIMA ----------------------------------- */

/** GET /api/Sima/user/qr/{userId}: QR yalnız "yenilə" düyməsi ilə yenidən alınır */
export const useSimaQrQuery = (userId: string) =>
  useQuery({
    queryKey: queryKeys.simaQr(userId),
    queryFn: () => simaService.getUserQr(),
    enabled: !!userId,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    // "Artıq təsdiqlənib" xəta yox, uğur sayılır
    meta: { silentError: (e) => e instanceof ApiError && e.is(SIMA_ALREADY_VERIFIED_CODE) },
  });

/** POST /api/Account/verify-user/{userId}: uğurlu olarsa təsdiqlənib, xəta: hələ yox (toast göstərilmir) */
export const useSimaVerifyMutation = (userId: string) =>
  useMutation({ mutationFn: () => simaService.verifyUser(), meta: { silentError: true } });
