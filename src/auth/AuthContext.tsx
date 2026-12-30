import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { authService } from '@/api/auth';
import { ensureFreshAccessToken, forceRefreshAccessToken, setOnSessionExpired, setOnTokenRefreshed } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { tokenStorage } from '@/api/tokenStorage';
import type { AuthTokens } from '@/api/types';
import { useToast } from '@/components/ui/Toast';
import { deleteFcmToken } from '@/push/push';
import { stopTracking } from '@/tracking/trackingService';

import { decodeJwt } from './jwt';
import { permissionsFromClaims, userKindOf, type Permission, type UserKind } from './permissions';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthUser {
  /** SIMA sorğuları üçün istifadəçi id-si (token-dəki nameid / sub və s.) */
  id: string;
  email: string;
  name: string;
  /** Token-dəki `corporate_name` (şirkətin adı); yoxdursa boş */
  companyName: string;
  /** Token-dəki `sima_verified` claim-i. Claim yoxdursa true sayılır (bloklamırıq). */
  simaVerified: boolean;
  /** Tokendəki `permission` claim-i (massiv şəklində) */
  permissions: string[];
  /** Permission yoxdursa 'user', varsa 'moderator' */
  kind: UserKind;
}

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  /** Giriş edilməyibsə null */
  kind: UserKind | null;
  hasPermission: (permission: Permission) => boolean;
  /** Token-i yeniləyib istifadəçi məlumatını yeniləyir (məs. SIMA təsdiqindən sonra). Yeni istifadəçini qaytarır. */
  refreshSession: () => Promise<AuthUser>;
  /** Hazır tokenlərlə birbaşa giriş (məs. SIMA təsdiq cavabından). Yeni istifadəçini qaytarır. */
  signInWithTokens: (tokens: AuthTokens) => Promise<AuthUser>;
  /** Uğurlu olarsa istifadəçini qaytarır, xəta olarsa ApiError atır */
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  /** Server mesajını qaytarır */
  changePassword: (currentPassword: string, newPassword: string) => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const EMAIL_CLAIMS = ['email', 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'];
const ID_CLAIMS = [
  'userId',
  'user_id',
  'nameid',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier',
  'sub',
];
const NAME_CLAIMS = ['name', 'fullName', 'unique_name', 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'];

/** `sima_verified` true/false, "true"/"false", "True"/"False" kimi gələ bilər. Yoxdursa true. */
const parseBoolClaim = (value: unknown): boolean => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.trim().toLowerCase() !== 'false';
  return true;
};

/** Tokendən istifadəçi məlumatı */
const userFromToken = (token: string): AuthUser => {
  const claims = decodeJwt(token) ?? {};
  const first = (keys: string[]) =>
    keys
      .map((k) => claims[k])
      .map((v) => (typeof v === 'number' ? String(v) : v))
      .find((v): v is string => typeof v === 'string' && v.length > 0);
  const permissions = permissionsFromClaims(claims);
  return {
    id: first(ID_CLAIMS) ?? '',
    simaVerified: parseBoolClaim(claims.sima_verified),
    email: first(EMAIL_CLAIMS) ?? '',
    name: first(NAME_CLAIMS) ?? '',
    companyName: first(['corporate_name']) ?? '',
    permissions,
    kind: userKindOf(permissions),
  };
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);

  const applyToken = useCallback((accessToken: string) => {
    setUser(userFromToken(accessToken));
    setStatus('authenticated');
  }, []);

  const reset = useCallback(() => {
    // Sessiya bitəndə əvvəlki istifadəçinin keşlənmiş sorğu nəticələri silinir
    queryClient.clear();
    void stopTracking();
    void deleteFcmToken();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  // Tətbiq açılanda saxlanmış sessiyanı bərpa et (lazım olsa token yenilənir)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const accessToken = await ensureFreshAccessToken();
        if (cancelled) return;
        if (accessToken) applyToken(accessToken);
        else reset();
      } catch {
        // sessiya bitibsə tokenlər artıq silinib
        if (!cancelled) reset();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyToken, reset]);

  // Refresh token da keçərsiz olanda (və ya başqa cihazda giriş ediləndə) login-ə qayıt
  useEffect(() => {
    setOnSessionExpired(() => {
      reset();
      toast.warning('Sessiya bitdi, yenidən daxil olun');
    });
    return () => setOnSessionExpired(null);
  }, [toast, reset]);

  // Token arxada yenilənəndə istifadəçi də yenilənir: yeni tokendə permission-lar və s. fərqli ola bilər
  useEffect(() => {
    setOnTokenRefreshed((accessToken) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next = userFromToken(accessToken);
        return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
      });
    });
    return () => setOnTokenRefreshed(null);
  }, []);

  // Giriş edilibsə: tətbiq ön plana qayıdanda və aktiv ikən hər 30 saniyədə token müddətini yoxla
  useEffect(() => {
    if (status !== 'authenticated') return;
    const check = () => {
      ensureFreshAccessToken().catch(() => {});
    };
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    const timer = setInterval(() => AppState.currentState === 'active' && check(), 30_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [status]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { accessToken } = await authService.signIn(email, password);
      applyToken(accessToken);
      return userFromToken(accessToken);
    },
    [applyToken],
  );

  const logout = useCallback(async () => {
    await authService.logout();
    reset();
  }, [reset]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const message = await authService.changePassword(currentPassword, newPassword);
    const tokens = await tokenStorage.getTokens();
    if (tokens) setUser(userFromToken(tokens.accessToken));
    return message;
  }, []);

  const refreshSession = useCallback(async () => {
    const accessToken = await forceRefreshAccessToken();
    applyToken(accessToken);
    return userFromToken(accessToken);
  }, [applyToken]);

  const signInWithTokens = useCallback(
    async (tokens: AuthTokens) => {
      const old = await tokenStorage.getTokens();
      await tokenStorage.setTokens({ ...tokens, refreshToken: tokens.refreshToken || old?.refreshToken || '' });
      applyToken(tokens.accessToken);
      return userFromToken(tokens.accessToken);
    },
    [applyToken],
  );

  const hasPermission = useCallback((permission: Permission) => !!user?.permissions.includes(permission), [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      kind: user?.kind ?? null,
      hasPermission,
      refreshSession,
      signInWithTokens,
      login,
      logout,
      changePassword,
    }),
    [status, user, hasPermission, refreshSession, signInWithTokens, login, logout, changePassword],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth AuthProvider daxilində istifadə olunmalıdır');
  return ctx;
}
