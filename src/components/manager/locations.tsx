import { useRouter } from 'expo-router';

import { LocationStatus } from '@/api/locations';
import type { CurrentLocation, TripGroup } from '@/api/manager/types';
import type { Theme } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateTime } from '@/utils/format';

import type { MapPoint } from './AppMap';
import { ActionRow, Card, CardTitle, InfoRow } from './common';

/** Lokasiya vəziyyəti (izləmə, canlı, marşrut): ad backend-in label-ıdır, rəng status dəyərinə görə; null olarsa göstərilmir */
export const locationState = (
  status: CurrentLocation['status'],
  theme: Theme,
): { value?: string; color?: string } => {
  switch (status?.value) {
    case LocationStatus.Received:
      return { value: status.label, color: theme.success };
    case LocationStatus.Unavailable:
      return { value: status.label, color: theme.warning };
    case LocationStatus.Missed:
      return { value: status.label, color: theme.danger };
    default:
      return { value: status?.label };
  }
};

/** Canlı və marşrut ekranlarına ötürülən parametrlər; `trip` marşrutda "Ezamiyyət ərzində" üçündür */
export const locationParams = (user: { userId: string; fullName: string }, trip?: TripGroup) => ({
  userId: user.userId,
  name: user.fullName,
  ...(trip && { groupId: trip.id }),
  ...(trip?.activeFrom && { activeFrom: trip.activeFrom }),
  ...(trip?.activeTo && { activeTo: trip.activeTo }),
});

export const toMapPoints = (locations: CurrentLocation[] | undefined): MapPoint[] =>
  (locations ?? []).flatMap((l) =>
    l.latitude == null || l.longitude == null
      ? []
      : [
          {
            id: l.userId,
            latitude: l.latitude,
            longitude: l.longitude,
            title: l.fullName,
            label: l.fullName?.trim().charAt(0).toLocaleUpperCase('az') || '?',
            description: `${l.phoneNumber ?? ''} · ${formatDateTime(l.lastSeenAt)}`,
            dimmed: l.status?.value !== LocationStatus.Received,
          },
        ],
  );

/** İşçinin son lokasiyası, "Canlı" və "Marşrut" keçidləri */
export function LocationCard({
  location,
  trip,
  showGroup,
  showLive = true,
}: {
  location: CurrentLocation;
  /** İşçinin ezamiyyət qrupu */
  trip?: TripGroup;
  showGroup?: boolean;
  /** Bitmiş qrupda canlı lokasiya istənmir (backend 917) */
  showLive?: boolean;
}) {
  const theme = useTheme();
  const router = useRouter();
  const params = locationParams(location, trip);
  return (
    <Card>
      <CardTitle>{location.fullName}</CardTitle>
      {showGroup && <InfoRow label="Qrupun adı" value={trip?.name} />}
      <InfoRow label="Telefon nömrəsi" value={location.phoneNumber} />
      <InfoRow
        label="Lokasiya göndərmə intervalı"
        value={location.intervalMinutes ? `Hər ${location.intervalMinutes} dəqiqədən bir` : null}
      />
      <InfoRow label="Lokasiya vəziyyəti" {...locationState(location.status, theme)} />
      <InfoRow label="Son lokasiya göndərdiyi vaxt" value={formatDateTime(location.lastSeenAt)} />
      <ActionRow
        actions={[
          ...(showLive
            ? [
                {
                  title: 'Canlı',
                  primary: true,
                  onPress: () => router.push({ pathname: '/moderator/live/[userId]', params }),
                },
              ]
            : []),
          { title: 'Marşrut', onPress: () => router.push({ pathname: '/moderator/route/[userId]', params }) },
        ]}
      />
    </Card>
  );
}
