import { Stack } from 'expo-router';

import PermissionGate from '@/components/PermissionGate';
import TrackingRunner from '@/tracking/TrackingRunner';

// User tərəfi: iş saatında icazələr verilməyincə və ya GPS söndürüləndə ekranlar açılmır (lokasiyadan "İndi yox" ilə imtina etmək olar). Əsas ekran alt tab-lardır, qrup detalı onların üstündə açılır.
export default function UserLayout() {
  return (
    <PermissionGate tracking={(ready) => <TrackingRunner ready={ready} />}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="group/[groupId]" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </PermissionGate>
  );
}
