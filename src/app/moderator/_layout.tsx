import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { useAuth } from '@/auth/AuthContext';
import { stopTracking } from '@/tracking/trackingService';

/**
 * Moderator / direktor tərəfi (tokendə ən azı bir permission var). Lokasiya icazəsi istənmir, my-config çağırılmır,
 * lokasiya göndərilmir. Cihazda əvvəlki işçi sessiyasından qalmış izləmə varsa burada dayandırılır.
 * Ekranlar portaldakı permission-larla qorunur.
 */
export default function ModeratorLayout() {
  const { hasPermission } = useAuth();

  useEffect(() => {
    void stopTracking().catch(() => {});
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
      <Stack.Protected guard={hasPermission('view_missed_updates')}>
        <Stack.Screen name="alerts" />
      </Stack.Protected>
      <Stack.Protected guard={hasPermission('view_locations')}>
        <Stack.Screen name="live/[userId]" />
        <Stack.Screen name="route/[userId]" />
      </Stack.Protected>
      <Stack.Protected guard={hasPermission('manage_tracking_groups')}>
        <Stack.Screen name="group/[groupId]" />
        <Stack.Screen name="group/[groupId]/[userId]" />
      </Stack.Protected>
    </Stack>
  );
}
