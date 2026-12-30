import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, BusinessCode } from '@/api/errors';
import { useCurrentLocationQuery, useLiveRequestQuery } from '@/api/manager/queries';
import { locationsApi } from '@/api/manager/service';
import { LiveRequestStatus, type LiveLocationRequest, type LiveRequestStatusValue } from '@/api/manager/types';
import { useAuth } from '@/auth/AuthContext';
import { AppMap } from '@/components/manager/AppMap';
import {
  BackHeader,
  Card,
  CardTitle,
  InfoRow,
  Notice,
  QueryState,
  openInMaps,
  usePullRefresh,
} from '@/components/manager/common';
import { locationState, toMapPoints } from '@/components/manager/locations';
import { Button, useToast } from '@/components/ui';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { formatDateTime, formatFullDateTime } from '@/utils/format';
import { offShiftLabel } from '@/utils/shift';

/** Canlı sorğunun nəticəsi: status dəyərinə görə. Mətn backend-in label-idir, burada yalnız label gəlməyəndə göstərilən ehtiyat var */
const LIVE_RESULT: Record<LiveRequestStatusValue, { type: 'info' | 'success' | 'warning' | 'danger'; text: string }> = {
  [LiveRequestStatus.Waiting]: { type: 'info', text: 'İşçinin telefonundan cavab gözlənilir...' },
  [LiveRequestStatus.Received]: { type: 'success', text: 'Canlı lokasiya alındı və xəritədə göstərilir.' },
  [LiveRequestStatus.Timeout]: { type: 'warning', text: 'İşçidən cavab gəlmədi.' },
  [LiveRequestStatus.GpsClosed]: { type: 'warning', text: 'İşçinin telefonunda GPS (lokasiya xidməti) bağlıdır.' },
  [LiveRequestStatus.PushNotDelivered]: { type: 'danger', text: 'Sorğu işçinin telefonuna çatdırılmadı.' },
};

/**
 * "Canlı": işçinin ən son lokasiyası, 15 saniyədən bir yenilənir.
 * İcazəsi olan (request_live_location) telefondan canlı lokasiya istəyə bilər.
 */
export default function LiveLocationScreen() {
  const theme = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { hasPermission } = useAuth();
  const params = useLocalSearchParams<{
    userId: string;
    name?: string;
    groupId?: string;
    activeFrom?: string;
    activeTo?: string;
  }>();
  const { userId = '', name } = params;
  const query = useCurrentLocationQuery(userId);
  const refreshControl = usePullRefresh(query.refetch);
  const l = query.data;
  const offShift = l?.hasShift === true && l.isInShift === false;

  const [sent, setSent] = useState<LiveLocationRequest | null>(null);
  const live = useLiveRequestQuery(sent).data ?? sent;
  const waiting = live?.status.value === LiveRequestStatus.Waiting;
  const requestLive = useMutation({
    mutationFn: () => locationsApi.requestLive(userId),
    onSuccess: ({ data, message }) => {
      setSent(data);
      if (data?.isExisting && message) toast.success(message);
    },
    // Serverin mesajını ümumi xəta bildirişi göstərir; burada status və düymə yenilənir
    onError: (e) => {
      if (e instanceof ApiError && e.is(BusinessCode.EmployeeOffShift)) void query.refetch();
    },
  });
  const received = live?.status.value === LiveRequestStatus.Received;
  // Cavabdakı nöqtə: canlı lokasiya və ya (isLastKnown) işçinin ən son göründüyü yer
  const requestPoint =
    live && (received || live.isLastKnown) && live.latitude != null && live.longitude != null
      ? { latitude: live.latitude, longitude: live.longitude, title: l?.fullName ?? name }
      : null;
  // "Alındı" yazısı yalnız canlı nöqtə həqiqətən gələndə göstərilir
  const outcome = live && (!received || (requestPoint && !live.isLastKnown)) && LIVE_RESULT[live.status.value];
  const result = outcome && { ...outcome, text: (!received && live.status.label) || outcome.text };
  const lastKnownNote =
    live?.isLastKnown && requestPoint
      ? [
          'Xəritədə işçinin ən son göründüyü yer göstərilir.',
          live.lastKnownAt && `Son lokasiya göndərdiyi vaxt: ${formatFullDateTime(live.lastKnownAt).replace(',', '')}`,
        ]
          .filter(Boolean)
          .join('\n')
      : null;

  // id-də koordinat var: işçi yerini dəyişəndə xəritə onun arxasınca gedir
  const points = (requestPoint ? [requestPoint] : toMapPoints(l ? [l] : [])).map((p) => ({
    ...p,
    id: `${p.latitude},${p.longitude}`,
    label: undefined,
  }));
  const point = points[0];

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: theme.background }]}>
      <BackHeader title={name ? `Canlı: ${name}` : 'Canlı lokasiya'} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={refreshControl}>
        {!query.isPending && hasPermission('request_live_location') && (
          <>
            <Button
              title={waiting ? 'Cavab gözlənilir' : 'Canlı lokasiyanı indi istə'}
              disabled={waiting || offShift}
              loading={requestLive.isPending}
              onPress={() => requestLive.mutate()}
              style={styles.button}
            />
            {!!result && <Notice {...result} />}
            {!!lastKnownNote && <Notice type="info" text={lastKnownNote} />}
          </>
        )}
        {!!point && <AppMap points={points} height={360} />}
        {l ? (
          <Card>
            <CardTitle>{l.fullName}</CardTitle>
            <InfoRow label="Telefon" value={l.phoneNumber} />
            <InfoRow
              label="Status"
              {...(offShift
                ? { value: offShiftLabel(l.nextShiftStartsAt), color: theme.warning }
                : locationState(l.status, theme))}
            />
            <InfoRow label="Son lokasiya yenilənmə vaxtı" value={formatDateTime(l.lastSeenAt)} />
          </Card>
        ) : (
          !point && (
            <QueryState
              pending={query.isPending}
              error={query.error}
              onRetry={query.refetch}
              emptyText="Lokasiya məlumatı yoxdur"
            />
          )
        )}
        {!!point && (
          <Button
            title="Google Maps-də aç"
            onPress={() => openInMaps(point.latitude, point.longitude)}
            style={styles.button}
          />
        )}
        {!!l && (
          <Button
            title="Marşruta bax"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/moderator/route/[userId]', params: { ...params, name: l.fullName } })
            }
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  button: { marginBottom: spacing.md },
});
