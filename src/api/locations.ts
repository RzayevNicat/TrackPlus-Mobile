/**
 * Lokasiya izləmə: GET /api/Locations/my-config və POST /api/Locations.
 * Bütün tarixlər serverin vaxtıdır; telefonun tarixi ilə müqayisə edilmir (bax: src/tracking/schedule.ts).
 */
import { API_CONFIG } from '@/config';
import type { PendingShiftDTO, ShiftDTO } from '@/utils/shift';

import { request } from './client';

/** Backend TrackingConfigDTO */
export interface TrackingConfigDTO {
  /** "İndi göndər": iş saatı xaricində false olur */
  isTracking: boolean;
  /** İşçinin iş saatı təyin olunub */
  hasShift?: boolean;
  isInShiftNow?: boolean;
  shift?: ShiftDTO | null;
  /** Hazırkı iş saatının bitmə anı */
  currentShiftEndsAt?: string | null;
  /** Növbəti iş saatının başlama anı; activeTo-dan sonraya düşürsə null */
  nextShiftStartsAt?: string | null;
  pendingShift?: PendingShiftDTO | null;
  /** Aktiv qrup üzvlüyünün intervalı (dəqiqə). İzləmə yoxdursa null */
  intervalMinutes?: number | null;
  trackingGroupId?: string | null;
  trackingGroupName?: string | null;
  activeFrom?: string | null;
  /** Lokasiya götürməyin bitmə vaxtı */
  activeTo?: string | null;
  lastLocationAt?: string | null;
  serverTime: string;
}

/** Lokasiya statusu (backend LocationStatus): izləmə və marşrutda yalnız bu üç dəyər var */
export const LocationStatus = {
  Received: 0,
  Unavailable: 1,
  Missed: 2,
} as const;
export type LocationStatusValue = (typeof LocationStatus)[keyof typeof LocationStatus];

export interface LocationBody {
  status: LocationStatusValue;
  /** Status 1-də göndərilmir */
  latitude?: number | null;
  longitude?: number | null;
  /** Yalnız canlı lokasiya sorğusuna cavabda: push-dakı requestId */
  liveRequestId?: string;
  /** Nöqtənin telefonda alındığı vaxt (ISO, UTC): son məlum nöqtə göndəriləndə köhnə olduğu görünsün */
}

export const locationService = {
  /** GET /api/Locations/my-config */
  async getMyConfig(): Promise<TrackingConfigDTO> {
    const url = API_CONFIG.endpoints.locationsMyConfig;
    const { data } = await request<TrackingConfigDTO>({ url, method: 'GET' });
    return data;
  },

  /** POST /api/Locations. Status 1 koordinatsız gedir: { status: 1 } (canlı sorğuda liveRequestId ilə) */
  async post(body: LocationBody): Promise<void> {
    const url = API_CONFIG.endpoints.locations;
    const data: LocationBody =
      body.status === LocationStatus.Unavailable ? { ...body, latitude: undefined, longitude: undefined } : body;
    await request({ url, method: 'POST', data });
  },
};
