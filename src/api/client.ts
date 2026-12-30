import axios, { AxiosError, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';

import { decodeJwt } from '@/auth/jwt';
import { API_CONFIG, PUBLIC_ENDPOINTS } from '@/config';
import { noteServerDate, serverNow } from '@/utils/serverClock';

import { ApiError, BusinessCode, displayableText, toErrorLines } from './errors';
import { pickTokens, tokenStorage } from './tokenStorage';
import type { ApiEnvelope, ApiResult, AuthTokens } from './types';

type RetriableConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
  /** Sorğunun göndərildiyi sessiya (tokenStorage.sessionId) */
  _sessionId?: number;
};

/** Sessiya bitəndə (refresh alınmadı) çağırılır: login ekranına qaytarmaq üçün */
let onSessionExpired: (() => void) | null = null;
export const setOnSessionExpired = (handler: (() => void) | null) => {
  onSessionExpired = handler;
};

/** Token səssiz yeniləndikdə çağırılır: tokendəki ad, permission və s. dəyişibsə ekran da yenilənsin */
let onTokenRefreshed: ((accessToken: string) => void) | null = null;
export const setOnTokenRefreshed = (handler: ((accessToken: string) => void) | null) => {
  onTokenRefreshed = handler;
};

/** Backend-in standart cavab formatı: { data, message, statusCode, isSuccess, errors } */
const isEnvelope = (v: unknown): v is ApiEnvelope =>
  typeof v === 'object' && v !== null && 'isSuccess' in v && 'statusCode' in v;

/**
 * Bəzi cavablar (xüsusən xəta gövdələri) PascalCase gəlir: { StatusCode, Message, IsSuccess, Data, Errors }.
 * Onları camelCase envelope-a çeviririk ki, qalan kod bir formatla işləsin.
 */
const normalizeEnvelope = (data: unknown): unknown => {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return data;
  const d = data as Record<string, unknown>;
  if (!('StatusCode' in d) && !('IsSuccess' in d)) return data;
  return {
    data: d.data ?? d.Data ?? null,
    message: d.message ?? d.Message ?? null,
    statusCode: d.statusCode ?? d.StatusCode,
    isSuccess: d.isSuccess ?? d.IsSuccess ?? false,
    errors: d.errors ?? d.Errors ?? null,
  };
};

const transformResponse = [
  ...(Array.isArray(axios.defaults.transformResponse) ? axios.defaults.transformResponse : []),
  normalizeEnvelope,
];

const isPublicEndpoint = (url?: string) => !!url && PUBLIC_ENDPOINTS.some((p) => url.endsWith(p));

/** HTTP status + gövdədən ApiError düzəldir */
const mapHttpError = (status: number, data: unknown): ApiError => {
  const env = isEnvelope(data) ? data : undefined;
  // Envelope olmayan cavab: { message } və ya ASP.NET ProblemDetails { title, detail, errors: { Sahə: [...] } }
  const raw = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const opts = { status, errors: toErrorLines(env ? env.errors : raw.errors) };
  const message = displayableText(env ? env.message : (raw.message ?? raw.detail));

  // İş saatı xaricində: HTTP statusu nə olursa olsun gövdədəki koddan tanınır
  if (env?.statusCode === BusinessCode.OffShift) {
    return new ApiError('BUSINESS', message ?? 'Hazırda iş saatlarınızdan kənardasınız', { ...opts, businessCode: env.statusCode });
  }
  // Aktiv qrup yoxdur: eyni qayda ilə
  if (env?.statusCode === BusinessCode.NoActiveGroup) {
    return new ApiError('BUSINESS', message ?? 'Aktiv qrupunuz yoxdur', { ...opts, businessCode: env.statusCode });
  }
  if (status === 400) {
    // Biznes xətaları HTTP 400 ilə gəlir, əsl səbəb gövdədəki statusCode-dadır
    return env
      ? new ApiError('BUSINESS', message ?? 'Əməliyyat icra olunmadı', { ...opts, businessCode: env.statusCode })
      : new ApiError('VALIDATION', message ?? 'Məlumatlar yanlışdır', opts);
  }
  if (status === 401) return new ApiError('UNAUTHORIZED', message ?? 'Sessiya bitib', opts);
  if (status === 403) return new ApiError('FORBIDDEN', message ?? 'İcazə yoxdur', opts);
  if (status === 404) return new ApiError('NOT_FOUND', message ?? 'Məlumat tapılmadı', opts);
  if (status === 429) return new ApiError('TOO_MANY_REQUESTS', message ?? 'Çox sorğu göndərildi, bir az gözləyin', opts);
  if (status >= 500) return new ApiError('SERVER', message ?? 'Xəta baş verdi, yenidən cəhd edin', opts);
  return new ApiError('UNKNOWN', message ?? 'Naməlum xəta baş verdi', opts);
};

const toApiError = (error: AxiosError): ApiError => {
  if (!error.response) {
    if (__DEV__) {
      console.warn(
        '[api] network error:',
        error.code,
        error.message,
        `${error.config?.baseURL ?? ''}${error.config?.url ?? ''}`,
      );
    }
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      // Sorğu serverə çatmadı və ya server cavab vermədi (firewall, server yalnız localhost-da işləyir və s.)
      return new ApiError('NETWORK', 'Server cavab vermir. Bir az sonra yenidən cəhd edin');
    }
    if (!API_CONFIG.baseURL) {
      // Build zamanı EXPO_PUBLIC_API_URL verilməyib: sorğunun gedəcəyi ünvan yoxdur
      return new ApiError('NETWORK', 'Server ünvanı təyin olunmayıb (EXPO_PUBLIC_API_URL)');
    }
    return new ApiError('NETWORK', 'Serverə qoşulmaq mümkün olmadı. Şəbəkəni və serverin işlədiyini yoxlayın');
  }
  return mapHttpError(error.response.status, error.response.data);
};

const sessionExpiredError = () =>
  new ApiError('SESSION_EXPIRED', 'Sessiya bitib, yenidən daxil olun', { status: 401 });

/**
 * Sessiyanı bitirir və atılacaq xətanı qaytarır. Paralel sorğular eyni anda uğursuz olsa da bir dəfə işləyir;
 * sorğu göndəriləndən sonra çıxış / yeni giriş edilibsə yeni sessiyaya toxunulmur.
 */
const sessionExpired = async (sessionId: number): Promise<ApiError> => {
  if (sessionId === tokenStorage.sessionId()) {
    try {
      await tokenStorage.clear();
    } finally {
      onSessionExpired?.();
    }
  }
  return sessionExpiredError();
};

/* ------------------------------------------------------------------ */
/* Refresh                                                             */
/* ------------------------------------------------------------------ */

class SessionExpiredError extends Error {}

/** Portalda olduğu kimi: HTTP 910 = hesab deaktiv edilib, sessiya bağlanır */
const ACCOUNT_DISABLED_STATUS = 910;

/** Server refresh token haqqında özü danışır, məs. "Refresh token etibarsızdır" */
const REFRESH_TOKEN_TEXT = /refresh[\s_-]*token/i;

/**
 * Server refresh token-i rədd edib? Onda istifadəçi login-ə qaytarılır.
 * Rədd: istənilən 4xx, backend-in öz kodları (HTTP 9xx) və mətnində refresh token yazılan 5xx.
 * Müvəqqəti xəta (sessiya qalır): cavab yoxdur, 408, 429, adi 5xx və JSON olmayan 404 (ünvan tapılmadı).
 */
const isRefreshRejected = (status: number | undefined, data: unknown): boolean => {
  if (status === undefined || status === 408 || status === 429) return false;
  if (status === 404) return typeof data === 'object' && data !== null;
  if (status < 500 || status >= 600) return true;
  const body = (typeof data === 'object' && data !== null ? data : { message: data }) as Record<string, unknown>;
  const texts = [body.message, body.detail, body.title].map(displayableText);
  return [...texts, ...toErrorLines(body.errors)].some((t) => !!t && REFRESH_TOKEN_TEXT.test(t));
};

/** Interceptor-suz ayrıca instance: refresh sorğusu özü 401 alsa sonsuz dövr olmasın */
const refreshHttp = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeoutMs,
  transformResponse,
  headers: { 'Content-Type': 'application/json' },
});

const performRefresh = async (): Promise<string> => {
  const tokens = await tokenStorage.getTokens();
  const sessionId = tokenStorage.sessionId();
  if (!tokens?.refreshToken) throw new SessionExpiredError();

  try {
    const { data, headers } = await refreshHttp.post(API_CONFIG.endpoints.refresh, {
      // Portal (TrackPlus-Front) ilə eyni gövdə: refresh token `token` sahəsində gedir
      token: tokens.refreshToken,
    });
    noteServerDate(headers?.date);
    // JSON olmayan 2xx (məs. Wi-Fi giriş səhifəsi) serverin rədd cavabı deyil: sessiya qalır
    if (typeof data !== 'object' || data === null) {
      throw new ApiError('SERVER', 'Serverdən düzgün cavab gəlmədi, yenidən cəhd edin');
    }
    if (isEnvelope(data) && !data.isSuccess) throw new SessionExpiredError();
    const fresh = pickTokens(isEnvelope(data) ? data.data : data);
    if (!fresh) throw new SessionExpiredError();
    // Refresh gedərkən çıxış edilib: gələn tokenlər saxlanılmır
    if (sessionId !== tokenStorage.sessionId()) throw sessionExpiredError();
    // Refresh gedərkən şifrə dəyişmə / SIMA təsdiqi daha yeni tokenlər yazıb: onların üstünə yazılmır
    const current = await tokenStorage.getTokens();
    if (current && current.accessToken !== tokens.accessToken) return current.accessToken;
    // Refresh token hər dəfə yenilənə bilər, köhnəsi keçərsiz olur: yeni cütü dərhal saxla
    await tokenStorage.setTokens({ ...fresh, refreshToken: fresh.refreshToken || tokens.refreshToken });
    onTokenRefreshed?.(fresh.accessToken);
    return fresh.accessToken;
  } catch (e) {
    if (e instanceof SessionExpiredError) throw e;
    if (axios.isAxiosError(e)) {
      noteServerDate(e.response?.headers?.date);
      if (__DEV__) {
        const body = e.response?.data as { message?: unknown; title?: unknown } | undefined;
        console.warn('[auth] refresh alınmadı:', e.response?.status ?? e.code, displayableText(body?.message ?? body?.title) ?? '');
      }
      if (isRefreshRejected(e.response?.status, e.response?.data)) {
        // Amma bu arada şifrə dəyişmə / SIMA yeni tokenlər yazıbsa rədd olunan köhnə tokendir: yenisi ilə davam
        const newer = sessionId === tokenStorage.sessionId() ? (await tokenStorage.getTokens())?.accessToken : undefined;
        if (newer && newer !== tokens.accessToken) return newer;
        throw new SessionExpiredError();
      }
      // Qalan xətalar: sessiya qalır, sonra yenidən cəhd oluna bilər
      throw toApiError(e);
    }
    throw e;
  }
};

/** Paralel sorğular 401 alsa belə yalnız BİR refresh göndərilir */
let refreshPromise: Promise<string> | null = null;
const refreshAccessToken = (): Promise<string> => {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

/** Müddət bitməsinə ən çoxu bu qədər qalmış token "bitir" sayılır və əvvəlcədən yenilənir */
const MAX_EXPIRY_MARGIN_MS = 60_000;
/** Qısa ömürlü tokendə ehtiyat ömrün bu hissəsidir: 10 saniyəlik token girişdən dərhal sonra "bitir" sayılmasın */
const EXPIRY_MARGIN_RATIO = 0.2;

/** Tarix saat qurşağı işarəsi olmadan gələrsə Bakı vaxtı (UTC+4) sayılır */
const parseBakuTime = (iso: string): number => {
  if (!iso) return NaN;
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(iso);
  return Date.parse(hasZone ? iso : `${iso}+04:00`);
};

/**
 * Token yenilənməlidir? Əsas mənbə tokenin öz `exp` claim-idir (həmişə UTC). `accessTokenExpireAt` yalnız ehtiyatdır:
 * qurşaqsız gələndə əslində UTC olsa 4 saat səhv oxunar və hər sorğudan əvvəl lazımsız refresh gedər.
 */
const isAccessTokenExpiring = (tokens: AuthTokens): boolean => {
  const claims = decodeJwt(tokens.accessToken);
  const exp = claims?.exp;
  const expiresAt = typeof exp === 'number' ? exp * 1000 : parseBakuTime(tokens.accessTokenExpireAt);
  if (!Number.isFinite(expiresAt)) return false;
  const issued = claims?.iat ?? claims?.nbf;
  // Ömrü bilinmirsə ehtiyat yoxdur: vaxtı bitəndə (və ya 401 gələndə) yenilənir
  const lifetimeMs = typeof exp === 'number' && typeof issued === 'number' ? Math.max(0, exp - issued) * 1000 : 0;
  const marginMs = Math.min(MAX_EXPIRY_MARGIN_MS, lifetimeMs * EXPIRY_MARGIN_RATIO);
  return expiresAt - serverNow() <= marginMs;
};

/**
 * Token-i müddətindən asılı olmayaraq yeniləyir (məs. SIMA təsdiqindən sonra yeni claim-ləri almaq üçün).
 * Refresh rədd olunarsa sessiya bitir və ApiError atılır.
 */
export const forceRefreshAccessToken = async (): Promise<string> => {
  const sessionId = tokenStorage.sessionId();
  try {
    return await refreshAccessToken();
  } catch (e) {
    if (e instanceof SessionExpiredError) throw await sessionExpired(sessionId);
    throw e;
  }
};

/**
 * Access token-in müddəti bitibsə (və ya bitməyə az qalıbsa) sorğudan ƏVVƏL yeniləyir.
 * Şəbəkə xətası olarsa köhnə token qaytarılır (sessiya silinmir).
 */
export const ensureFreshAccessToken = async (): Promise<string | undefined> => {
  const tokens = await tokenStorage.getTokens();
  const sessionId = tokenStorage.sessionId();
  if (!tokens) return undefined;

  if (!isAccessTokenExpiring(tokens)) return tokens.accessToken;

  try {
    return await refreshAccessToken();
  } catch (e) {
    if (e instanceof SessionExpiredError) throw await sessionExpired(sessionId);
    // Gözləyərkən çıxış edilib: köhnə token ilə sorğu göndərilmir
    if (sessionId !== tokenStorage.sessionId()) throw sessionExpiredError();
    return tokens.accessToken;
  }
};

/* ------------------------------------------------------------------ */
/* Əsas client                                                         */
/* ------------------------------------------------------------------ */

export const apiClient = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeoutMs,
  transformResponse,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use(async (config) => {
  if (!isPublicEndpoint(config.url)) {
    const accessToken = await ensureFreshAccessToken();
    // Giriş edilməyib (məs. çıxışdan sonra gecikən sorğu): tokensiz göndərmək yalnız 401 verər
    if (!accessToken) throw sessionExpiredError();
    config.headers.Authorization = `Bearer ${accessToken}`;
    (config as RetriableConfig)._sessionId = tokenStorage.sessionId();
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    noteServerDate(response.headers?.date);
    // HTTP 2xx olsa da isSuccess=false gələ bilər
    if (isEnvelope(response.data) && !response.data.isSuccess) {
      throw new ApiError('BUSINESS', displayableText(response.data.message) ?? 'Əməliyyat icra olunmadı', {
        status: response.status,
        businessCode: response.data.statusCode,
        errors: toErrorLines(response.data.errors),
      });
    }
    return response;
  },
  async (error: AxiosError | ApiError) => {
    if (error instanceof ApiError) throw error; // sorğu interceptor-undan gələn (sessiya bitib)
    noteServerDate(error.response?.headers?.date);
    const original = error.config as RetriableConfig | undefined;
    if (error.response?.status === ACCOUNT_DISABLED_STATUS && original && !isPublicEndpoint(original.url)) {
      throw await sessionExpired(original._sessionId ?? tokenStorage.sessionId());
    }
    const is401 = error.response?.status === 401 && !!original && !isPublicEndpoint(original.url);
    if (!is401 || !original) throw toApiError(error);

    // Cavab gözlənilərkən çıxış edilib: sorğu növbəti istifadəçinin tokeni ilə təkrarlanmamalıdır
    const sessionId = original._sessionId ?? tokenStorage.sessionId();
    if (sessionId !== tokenStorage.sessionId()) throw sessionExpiredError();

    const alreadyRetried = original._retry || original.headers?.get?.('X-Auth-Retry') === '1';
    if (alreadyRetried) {
      // Refresh uğurlu olub, yəni sessiya etibarlıdır: portaldakı kimi yalnız bu sorğu xəta verir, çıxış edilmir
      throw new ApiError('UNAUTHORIZED', 'Server bu sorğunu qəbul etmədi (401)', { status: 401 });
    }

    // 401: bir dəfə refresh et, uğurlu olsa sorğunu təkrarla, olmasa login-ə qayıt
    original._retry = true;
    original.headers.set('X-Auth-Retry', '1');
    const current = (await tokenStorage.getTokens())?.accessToken;
    // Token bu sorğu gedərkən artıq yenilənibsə ikinci refresh lazım deyil, sadəcə təzə token ilə təkrarlanır
    const alreadyRefreshed = !!current && original.headers.Authorization !== `Bearer ${current}`;
    if (!alreadyRefreshed) {
      try {
        await refreshAccessToken();
      } catch (e) {
        if (e instanceof SessionExpiredError) throw await sessionExpired(sessionId);
        throw e; // şəbəkə/server xətası: sessiyanı silmirik
      }
    }
    if (sessionId !== tokenStorage.sessionId()) throw sessionExpiredError();
    return apiClient(original); // təzə tokeni sorğu interceptor-u yazır
  },
);

/** Cavabı { data, message } şəklinə salır (envelope olsa da, olmasa da) */
export const request = <T = unknown>(config: AxiosRequestConfig): Promise<ApiResult<T>> =>
  apiClient.request(config).then((r) => {
    const body: unknown = r.data;
    if (isEnvelope(body)) return { data: body.data as T, message: body.message ?? '' };
    const raw = (body ?? {}) as { message?: unknown };
    return { data: body as T, message: typeof raw.message === 'string' ? raw.message : '' };
  });

/** Tipli köməkçi metodlar: cavabdakı `data`-nı qaytarır */
export const http = {
  get: <T>(url: string, config?: AxiosRequestConfig) =>
    request<T>({ ...config, url, method: 'GET' }).then((e) => e.data),
  post: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    request<T>({ ...config, url, method: 'POST', data: body }).then((e) => e.data),
  put: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    request<T>({ ...config, url, method: 'PUT', data: body }).then((e) => e.data),
  delete: <T>(url: string, config?: AxiosRequestConfig) =>
    request<T>({ ...config, url, method: 'DELETE' }).then((e) => e.data),
};
