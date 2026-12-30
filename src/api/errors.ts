/** Backend cavabındakı biznes xətası kodları (HTTP 400 ilə gəlir) */
export const BusinessCode = {
  InvalidCredentials: 900,
  ActionFailed: 903,
  Otp: 904,
  AccountDisabled: 910,
  LoginBlocked: 913,
  /** İşçinin aktiv qrupu yoxdur: POST /api/Locations nöqtəni qəbul etmir */
  NoActiveGroup: 917,
  /** 927, 928: seçilmiş işçi qrupa əlavə oluna bilməz (deaktiv edilib və ya moderator / direktor olub) */
  MemberNotAllowed: 927,
  MemberNotAllowedAlt: 928,
  /** İş saatı xaricindədir: POST /api/Locations nöqtəni qəbul etmir */
  OffShift: 930,
  /** İşçi iş saatından kənardadır: canlı lokasiya istənilə bilməz (request-live) */
  EmployeeOffShift: 931,
  NotFound: 999,
} as const;

export type ApiErrorCode =
  | 'NETWORK'
  | 'UNAUTHORIZED'
  /** Refresh də alınmadı: AuthContext özü bildiriş göstərib login-ə qaytarır */
  | 'SESSION_EXPIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'BUSINESS'
  | 'VALIDATION'
  | 'TOO_MANY_REQUESTS'
  | 'SERVER'
  | 'UNKNOWN';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;
  /** Biznes xətasının əsl kodu (900, 903, 904, 910, 913, 999) */
  readonly businessCode?: number;
  readonly errors?: string[];

  constructor(
    code: ApiErrorCode,
    /** İstifadəçiyə birbaşa göstərilə bilən mesaj */
    message: string,
    opts: { status?: number; businessCode?: number; errors?: string[] | null } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = opts.status;
    this.businessCode = opts.businessCode;
    this.errors = opts.errors ?? undefined;
  }

  is(businessCode: number): boolean {
    return this.businessCode === businessCode;
  }
}

const MAX_TEXT_LENGTH = 300;
const MAX_ERROR_LINES = 4;
/** Stack trace, exception adı, HTML və ya token olan mətn istifadəçiyə göstərilmir */
const TECHNICAL_TEXT = /\n\s*at\s|Exception\b|\bSystem\.[A-Z]|<\/?[a-zA-Z!]|\beyJ[\w-]{10,}|\bBearer\s/;

/** Serverdən gələn mətn göstərilə biləndirsə onu, yoxsa undefined qaytarır */
export const displayableText = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return text && text.length <= MAX_TEXT_LENGTH && !TECHNICAL_TEXT.test(text) ? text : undefined;
};

/** Validasiya xətaları: ["..."], { Sahə: ["..."] } və ya [{ message: "..." }] formatından sətirlər */
export const toErrorLines = (value: unknown): string[] => {
  if (Array.isArray(value)) return [...new Set(value.flatMap(toErrorLines))];
  if (typeof value === 'object' && value !== null) {
    const o = value as Record<string, unknown>;
    const own = o.message ?? o.Message ?? o.errorMessage ?? o.ErrorMessage;
    return toErrorLines(own ?? Object.values(o));
  }
  const text = displayableText(value);
  return text ? [text] : [];
};

/** Siyahı yüklənəndən sonra seçilmiş işçi deaktiv edilib və ya rolu dəyişib */
export const isMemberNotAllowed = (error: unknown): error is ApiError =>
  error instanceof ApiError &&
  (error.is(BusinessCode.MemberNotAllowed) || error.is(BusinessCode.MemberNotAllowedAlt));

/** 930 gövdədəki kod və ya (910 kimi) birbaşa HTTP status ola bilər */
export const isOffShiftError = (error: unknown): boolean =>
  error instanceof ApiError && (error.is(BusinessCode.OffShift) || error.status === BusinessCode.OffShift);

/** 917: aktiv qrup yoxdur (930 kimi, gövdədə və ya HTTP status-da) */
export const isNoActiveGroupError = (error: unknown): boolean =>
  error instanceof ApiError && (error.is(BusinessCode.NoActiveGroup) || error.status === BusinessCode.NoActiveGroup);

/** Server nöqtəni qəti rədd edib (917, 930): eyni nöqtə təkrar göndərilmir */
export const isLocationRejected = (error: unknown): boolean => isOffShiftError(error) || isNoActiveGroupError(error);

/** İş saatı xətası (929) bəzən "Validation failed" ilə gəlir, əsl mətn errors[0]-dadır: mesaj onunla əvəz olunur */
export const withFirstError = (error: unknown): unknown =>
  error instanceof ApiError && error.message.toLowerCase() === 'validation failed' && error.errors?.[0]
    ? new ApiError(error.code, error.errors[0], { status: error.status, businessCode: error.businessCode })
    : error;

/** İstifadəçiyə göstəriləcək mesaj: server mesajı, validasiya xətaları varsa hərəsi ayrı sətirdə */
export const getErrorMessage = (error: unknown, fallback = 'Xəta baş verdi, yenidən cəhd edin'): string => {
  if (!(error instanceof ApiError) || !error.message) return fallback;
  const lines = (error.errors ?? []).filter((line) => !error.message.includes(line));
  return [error.message, ...lines.slice(0, MAX_ERROR_LINES)].join('\n');
};
