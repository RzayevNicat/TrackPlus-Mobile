import { isCancelledError, MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { ApiError, getErrorMessage } from './errors';

/** Toast göstərilməyən xətalar: hamısı (true) və ya şərtə uyğun gələnlər */
type ErrorMeta = { silentError?: boolean | ((error: unknown) => boolean) };

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: ErrorMeta;
    mutationMeta: ErrorMeta;
  }
}

/** Backend xətalarını toast ilə göstərən funksiya: _layout.tsx-də qoşulur */
let showErrorToast: ((message: string) => void) | null = null;
export const setErrorToast = (handler: ((message: string) => void) | null) => {
  showErrorToast = handler;
};

/** Eyni mesaj bu müddətdə bir dəfə göstərilir (paralel sorğular eyni xəta ilə bitəndə) */
const SAME_MESSAGE_MS = 3000;
let lastToast = { message: '', at: 0 };

const notifyError = (error: unknown, meta: ErrorMeta | undefined) => {
  if (isCancelledError(error)) return;
  if (error instanceof ApiError && error.code === 'SESSION_EXPIRED') return; // bildirişi AuthContext göstərir
  const silent = meta?.silentError;
  if (typeof silent === 'function' ? silent(error) : silent) return;

  const message = getErrorMessage(error);
  const now = Date.now();
  if (message === lastToast.message && Math.abs(now - lastToast.at) < SAME_MESSAGE_MS) return;
  lastToast = { message, at: now };
  showErrorToast?.(message);
};

/** Xətada qalan vaxtaşırı sorğular: hər 15–30 saniyədən bir eyni toast çıxmasın, düzələnə qədər bir dəfə göstərilir */
const failingPolls = new Set<string>();

/** Yalnız şəbəkə / server xətalarında təkrar cəhd edilir; biznes və auth xətalarında yox */
const shouldRetry = (failureCount: number, error: unknown) =>
  failureCount < 2 && error instanceof ApiError && (error.code === 'NETWORK' || error.code === 'SERVER');

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (query.observers.some((o) => o.options.refetchInterval)) {
        if (failingPolls.has(query.queryHash)) return;
        failingPolls.add(query.queryHash);
      }
      notifyError(error, query.meta);
    },
    onSuccess: (_data, query) => {
      failingPolls.delete(query.queryHash);
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => notifyError(error, mutation.meta),
  }),
  defaultOptions: {
    queries: {
      retry: shouldRetry,
      // Mobil tətbiqdə "window focus" yoxdur; lazım olan yerdə AppState ilə özümüz yoxlayırıq
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});

export const queryKeys = {
  simaQr: (userId: string) => ['sima', 'qr', userId] as const,
};
