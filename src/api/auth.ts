/**
 * Giriş və sessiya servisi.
 * Token yenilənməsi (401 → refresh → təkrar sorğu) API client daxilində avtomatik edilir.
 */
import { API_CONFIG } from '@/config';

import { ensureFreshAccessToken, request } from './client';
import { ApiError } from './errors';
import { pickTokens, tokenStorage } from './tokenStorage';
import type { AuthTokens } from './types';

/** Şifrə qaydası: min 8 simvol, ən az bir hərf və bir rəqəm. Xəta mətni və ya null qaytarır. */
export const validatePassword = (password: string): string | null => {
  if (password.length < 8) return 'Şifrə ən azı 8 simvol olmalıdır';
  if (!/\p{L}/u.test(password) || !/\d/.test(password)) {
    return 'Şifrə ən azı bir hərf və bir rəqəm ehtiva etməlidir';
  }
  return null;
};

const saveSession = async (data: unknown): Promise<AuthTokens> => {
  const tokens = pickTokens(data);
  if (!tokens) throw new ApiError('UNKNOWN', 'Serverdən token gəlmədi');
  await tokenStorage.setTokens(tokens);
  return tokens;
};

export const authService = {
  /** POST /api/Account/corporate/sign-in: tokenləri saxlayır və qaytarır */
  async signIn(email: string, password: string): Promise<AuthTokens> {
    const { data } = await request({
      url: API_CONFIG.endpoints.signIn,
      method: 'POST',
      data: { email: email.trim(), password },
    });
    return saveSession(data);
  },

  /** POST /api/Account/logout: serverdə uğursuz olsa belə cihazdakı sessiya silinir */
  async logout(): Promise<void> {
    try {
      // Əvvəlcə yenilə, sonra oxu: refresh token dəyişə bilər, serverə köhnəsi yox, cari olan getməlidir
      await ensureFreshAccessToken();
      const tokens = await tokenStorage.getTokens();
      await request({
        url: API_CONFIG.endpoints.logout,
        method: 'POST',
        data: { refreshToken: tokens?.refreshToken },
      });
    } catch {
      // şəbəkə/401: yerli çıxış yenə də icra olunur
    } finally {
      await tokenStorage.clear();
    }
  },

  /* ----------------------------- Şifrə bərpası ---------------------------- */

  /**
   * POST /corporate/forgot-password: emailə 6 rəqəmli kod göndərir.
   * Cavabın `data`-sı istifadəçi id-sidir: sonrakı iki addımda email yox, bu id göndərilir (portalda olduğu kimi).
   */
  async forgotPassword(email: string): Promise<{ userId: string; message: string }> {
    const res = await request<string>({
      url: API_CONFIG.endpoints.forgotPassword,
      method: 'POST',
      data: { email: email.trim() },
    });
    if (typeof res.data !== 'string' || !res.data) throw new ApiError('UNKNOWN', 'Serverdən istifadəçi id-si gəlmədi');
    return { userId: res.data, message: res.message };
  },

  /** POST /corporate/verify-forgot-password: kodu yoxlayır */
  async verifyForgotPassword(id: string, otp: string): Promise<string> {
    const res = await request({
      url: API_CONFIG.endpoints.verifyForgotPassword,
      method: 'POST',
      data: { id, otp },
    });
    return res.message;
  },

  /** POST /corporate/reset-password: cavabda yeni sessiyanın tokenləri gəlir (yoxdursa null) */
  async resetPassword(
    id: string,
    otp: string,
    newPassword: string,
  ): Promise<{ tokens: AuthTokens | null; message: string }> {
    const res = await request({
      url: API_CONFIG.endpoints.resetPassword,
      method: 'POST',
      data: { id, otp, newPassword },
    });
    return { tokens: pickTokens(res.data), message: res.message };
  },

  /** POST /api/Account/change-password: cavabda yeni tokenlər gələrsə saxlanılır */
  async changePassword(currentPassword: string, newPassword: string): Promise<string> {
    const res = await request({
      url: API_CONFIG.endpoints.changePassword,
      method: 'POST',
      data: { currentPassword, newPassword },
    });
    const tokens = pickTokens(res.data);
    if (tokens) {
      const old = await tokenStorage.getTokens();
      await tokenStorage.setTokens({ ...tokens, refreshToken: tokens.refreshToken || old?.refreshToken || '' });
    }
    return res.message;
  },
};
