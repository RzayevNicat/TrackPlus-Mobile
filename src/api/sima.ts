/**
 * SIMA ilə şəxsiyyət təsdiqi (Portal.EPost-Front-dakı axının eynisi):
 * 1) GET  /api/Sima/user/qr/{userId}        → QR şəkli (base64 PNG) və SIMA tətbiqini açan link
 * 2) POST /api/Account/verify-user/{userId} → 2xx cavab: təsdiqlənib, xəta: hələ yox (5 saniyədən bir yoxlanır)
 */
import { API_CONFIG } from '@/config';

import { request } from './client';
import { ApiError } from './errors';
import { pickTokens } from './tokenStorage';
import type { AuthTokens } from './types';

export interface SimaQr {
  /** PNG şəkil, base64 (data: prefiksi olmadan) */
  contractQrBase64: string;
  /** SIMA tətbiqini açan link */
  contractUrl: string;
  userId?: string;
}

/** QR-ın etibarlılıq müddəti (portalda olduğu kimi 120 saniyə) */
export const SIMA_QR_EXPIRE_SECONDS = 120;
/** Təsdiqin yoxlanma intervalı */
export const SIMA_VERIFY_INTERVAL_SECONDS = 5;
/** Backend: istifadəçi artıq təsdiqlənib */
export const SIMA_ALREADY_VERIFIED_CODE = 902;

/** Təsdiq cavabı: backend uğurlu təsdiqdə yeni accessToken və refreshToken qaytarır */
export interface SimaVerifyResult {
  message: string;
  /** Cavabda token yoxdursa null (onda token refresh ilə yenilənir) */
  tokens: AuthTokens | null;
}

export const simaService = {
  async getUserQr(): Promise<SimaQr> {
    const { data } = await request<SimaQr>({ url: API_CONFIG.endpoints.simaUserQr(), method: 'GET' });
    if (!data?.contractQrBase64) throw new ApiError('UNKNOWN', 'QR kod alınmadı, yenidən cəhd edin');
    return data;
  },

  /** Təsdiqlənibsə mesajı və yeni tokenləri qaytarır, hələ təsdiqlənməyibsə xəta atır */
  async verifyUser(): Promise<SimaVerifyResult> {
    const { data, message } = await request({ url: API_CONFIG.endpoints.verifyUser(), method: 'POST' });
    return { message, tokens: pickTokens(data) };
  },
};
