/**
 * Cihazın FCM token-i backend-ə göndərilir: PUT {deviceToken}.
 * Endpoint src/config.ts-dəki `deviceToken` açarındadır.
 */
import { API_CONFIG } from '@/config';

import { request } from './client';

export const deviceService = {
  async registerToken(deviceToken: string): Promise<void> {
    const data = { deviceToken };
    await request({ url: API_CONFIG.endpoints.deviceToken, method: 'PUT', data });
  },
};
