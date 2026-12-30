import * as SecureStore from 'expo-secure-store';

import type { AuthTokens } from './types';

const KEYS = {
  access: 'gps.accessToken',
  refresh: 'gps.refreshToken',
  meta: 'gps.tokenMeta',
} as const;

/** iOS: ekran kilidli ikən də (arxa fon lokasiyası, push) oxunmalıdır; standart qayda yalnız kilid açıq ikən icazə verir */
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

type TokenMeta = Pick<AuthTokens, 'accessTokenExpireAt' | 'refreshTokenExpireAt'>;

/**
 * Tokenlər iOS Keychain / Android Keystore-da saxlanılır (expo-secure-store).
 * SecureStore olmayan mühitdə (məs. web) yalnız yaddaşda qalır.
 * Dəyərlər yaddaşda da keşlənir ki, hər sorğuda diskdən oxunmasın.
 */
let tokens: AuthTokens | null = null;
let hydrated = false;
let secureAvailable: boolean | null = null;
/** Hər clear() ilə artır: çıxışdan əvvəl başlamış sorğu / refresh köhnə sessiyaya aid olduğunu bununla bilir */
let sessionId = 0;

/** Diskə yazma və silmə növbə ilə gedir: gec bitən yazma çıxışdan sonra tokenləri geri qaytarmasın */
let writeQueue: Promise<unknown> = Promise.resolve();
const enqueueWrite = (write: () => Promise<unknown>): Promise<void> => {
  const run = writeQueue.then(write).then(() => undefined);
  writeQueue = run.catch(() => {});
  return run;
};

const isSecure = async (): Promise<boolean> => {
  if (secureAvailable === null) {
    try {
      secureAvailable = await SecureStore.isAvailableAsync();
    } catch {
      secureAvailable = false;
    }
  }
  return secureAvailable;
};

const parse = <T>(raw: string | null): T | null => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

const hydrate = async () => {
  if (hydrated) return;
  if (await isSecure()) {
    const [accessToken, refreshToken, meta] = await Promise.all([
      SecureStore.getItemAsync(KEYS.access),
      SecureStore.getItemAsync(KEYS.refresh),
      SecureStore.getItemAsync(KEYS.meta),
    ]);
    // Oxuma gedərkən giriş / çıxış olubsa yaddaşdakı dəyər daha təzədir
    if (hydrated) return;
    const m = parse<TokenMeta>(meta);
    tokens = accessToken
      ? {
          accessToken,
          refreshToken: refreshToken ?? '',
          accessTokenExpireAt: m?.accessTokenExpireAt ?? '',
          refreshTokenExpireAt: m?.refreshTokenExpireAt ?? '',
        }
      : null;
  }
  hydrated = true;
};

const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/** Backend cavabından tokenləri götürür (sahə adları fərqli ola bilər) */
export const pickTokens = (session: unknown): AuthTokens | null => {
  if (!session || typeof session !== 'object') return null;
  const s = session as Record<string, unknown>;
  const accessToken = str(s.accessToken) ?? str(s.access_token) ?? str(s.token);
  if (!accessToken) return null;
  return {
    accessToken,
    refreshToken: str(s.refreshToken) ?? str(s.refresh_token) ?? '',
    accessTokenExpireAt: str(s.accessTokenExpireAt) ?? str(s.accessTokenExpiration) ?? '',
    refreshTokenExpireAt: str(s.refreshTokenExpireAt) ?? str(s.refreshTokenExpiration) ?? '',
  };
};

export const tokenStorage = {
  async getTokens(): Promise<AuthTokens | null> {
    await hydrate();
    return tokens;
  },

  /** Cari sessiyanın nömrəsi; clear() onu dəyişir */
  sessionId: (): number => sessionId,

  /** Sign-in / refresh / change-password cavabındakı tokenləri saxlayır */
  async setTokens(t: AuthTokens): Promise<void> {
    hydrated = true;
    tokens = t;
    await enqueueWrite(async () => {
      if (!(await isSecure())) return;
      await Promise.all([
        SecureStore.setItemAsync(KEYS.access, t.accessToken, OPTIONS),
        t.refreshToken
          ? SecureStore.setItemAsync(KEYS.refresh, t.refreshToken, OPTIONS)
          : SecureStore.deleteItemAsync(KEYS.refresh),
        SecureStore.setItemAsync(
          KEYS.meta,
          JSON.stringify({
            accessTokenExpireAt: t.accessTokenExpireAt,
            refreshTokenExpireAt: t.refreshTokenExpireAt,
          } satisfies TokenMeta),
          OPTIONS,
        ),
      ]);
    });
  },

  async clear(): Promise<void> {
    sessionId += 1;
    tokens = null;
    hydrated = true;
    await enqueueWrite(async () => {
      if (!(await isSecure())) return;
      await Promise.all(Object.values(KEYS).map((k) => SecureStore.deleteItemAsync(k)));
    });
  },
};
