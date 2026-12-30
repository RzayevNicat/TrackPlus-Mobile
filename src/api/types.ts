/** Backend-in standart cavab formatı (uğurlu və xəta) */
export interface ApiEnvelope<T = unknown> {
  data: T;
  message: string | null;
  statusCode: number;
  isSuccess: boolean;
  errors: string[] | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  /** Saat qurşağı işarəsi olmadan gələrsə Bakı vaxtı sayılır: 2026-11-03T17:30:00 */
  accessTokenExpireAt: string;
  refreshTokenExpireAt: string;
}

/** `request` köməkçisinin nəticəsi: envelope olsa da, olmasa da eyni şəkil */
export interface ApiResult<T = unknown> {
  data: T;
  message: string;
}
