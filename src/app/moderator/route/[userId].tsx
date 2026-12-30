import { useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LocationStatus } from '@/api/locations';
import { useLocationHistoryQuery, useLocationTrackQuery } from '@/api/manager/queries';
import type { LocationRecord, TrackPoint } from '@/api/manager/types';
import { AppMap, isMapAvailable, type MapCoordinate, type MapPoint } from '@/components/manager/AppMap';
import { BackHeader, Badge, PagedList, QueryState, Segments, openInMaps } from '@/components/manager/common';
import { DateTimeField } from '@/components/manager/DateField';
import { locationState } from '@/components/manager/locations';
import { Button, useKeyboardVisible } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import { TIME_REGEX, bakuDateKey } from '@/utils/bakuTime';
import { formatFullDateTime, toMinuteKey, toSecondKey } from '@/utils/format';
import { isPeriodEnded } from '@/utils/groupStatus';

/** Bu gün / Ezamiyyət ərzində / seçilmiş tarix aralığı */
type RouteMode = 'today' | 'trip' | 'range';

/** Backend yerli vaxtla (Bakı) müqayisə edir: "YYYY-MM-DDTHH:mm" UTC-yə çevrilmədən, saat qurşağısız göndərilir */
const toRange = (from: string, to: string) => ({ From: `${from}:00`, To: `${to}:59` });

const MAP_HEIGHT = 260;

const EMPTY_TEXT: Record<RouteMode, string> = {
  today: 'Bu gün lokasiya yoxdur',
  trip: 'Ezamiyyət ərzində lokasiya yoxdur',
  range: 'Bu aralıqda lokasiya yoxdur',
};

/** Xəttin nöqtəsi ilə siyahının qeydi ayrı cavablarda gəlir: vaxt və koordinata görə tutuşdurulur */
const pointKey = (p: Pick<LocationRecord, 'latitude' | 'longitude' | 'receivedAt'>): string | null =>
  p.latitude == null || p.longitude == null
    ? null
    : `${toSecondKey(p.receivedAt)}|${p.latitude.toFixed(6)}|${p.longitude.toFixed(6)}`;

/** Qrupsuz marşrut: xətt siyahının koordinatlı qeydlərindən qurulur */
const trackOf = (records: LocationRecord[]): TrackPoint[] =>
  records.flatMap(({ latitude, longitude, receivedAt }) =>
    latitude == null || longitude == null ? [] : [{ latitude, longitude, receivedAt: receivedAt ?? '' }],
  );

/** Köhnədən yeniyə: backend-in göndərdiyi sıradan asılı deyil */
const byTime = (track: TrackPoint[]): TrackPoint[] =>
  [...track].sort((a, b) => (a.receivedAt < b.receivedAt ? -1 : a.receivedAt > b.receivedAt ? 1 : 0));

/** Toxunulan yerə ən yaxın nöqtə (uzunluq dərəcəsi enliyə görə qısalır) */
const nearestPoint = (track: TrackPoint[], at: MapCoordinate): TrackPoint | undefined => {
  const scale = Math.cos((at.latitude * Math.PI) / 180);
  let nearest: TrackPoint | undefined;
  let best = Infinity;
  for (const p of track) {
    const distance = (p.latitude - at.latitude) ** 2 + ((p.longitude - at.longitude) * scale) ** 2;
    if (distance < best) [nearest, best] = [p, distance];
  }
  return nearest;
};

/** Qeydin izahı: backend-in status dəyərinə görə (label-ə görə yox) */
const recordHint = (r: LocationRecord, pointNumber?: number): string | null => {
  switch (r.status?.value) {
    case LocationStatus.Received:
      return pointNumber
        ? `Xəritədə ${pointNumber} nömrəli nöqtə — baxmaq üçün klikləyin`
        : 'Lokasiya qəbul edilib';
    case LocationStatus.Unavailable:
      return 'Telefonda lokasiya xidməti (GPS) bağlı olub';
    case LocationStatus.Missed:
      return 'Qeyd olunan tarixdə lokasiya qəbul edilmədi';
    default:
      return null;
  }
};

/** "Marşrut": işçinin lokasiya qeydləri. Qrup verilibsə yalnız həmin qrupun qeydləri, aralıq isə ezamiyyət dövrü ilə məhduddur */
export default function RouteHistoryScreen() {
  const theme = useTheme();
  // Saat yazılanda xəritə gizlənir ki, sahə klaviaturanın altında qalmasın
  const keyboardVisible = useKeyboardVisible();
  const {
    userId = '',
    name,
    groupId,
    activeFrom,
    activeTo,
  } = useLocalSearchParams<{
    userId: string;
    name?: string;
    groupId?: string;
    activeFrom?: string;
    activeTo?: string;
  }>();
  const [today] = useState(() => bakuDateKey());
  // Ezamiyyət bitibsə "Bu gün" mənasızdır: pəncərə bütün dövrlə açılır
  const [tripEnded] = useState(() => !!activeFrom && isPeriodEnded(activeTo));
  const [mode, setMode] = useState<RouteMode>(tripEnded ? 'trip' : 'today');

  // Tarix aralığı ezamiyyət dövründən kənara çıxa bilməz ("YYYY-MM-DDTHH:mm" mətn kimi müqayisə olunur)
  const tripFrom = toMinuteKey(activeFrom);
  const tripTo = toMinuteKey(activeTo);
  const clamp = (key: string) => (tripFrom && key < tripFrom ? tripFrom : tripTo && key > tripTo ? tripTo : key);
  const minKey = tripFrom?.slice(0, 10);
  const maxKey = tripTo?.slice(0, 10) ?? (minKey && minKey > today ? minKey : today);

  // Sahələr boş açılır: yalnız istifadəçinin seçdiyi aralıq görünür
  const [fromKey, setFromKey] = useState<string | null>(null);
  const [fromTime, setFromTime] = useState('');
  const [toKey, setToKey] = useState<string | null>(null);
  const [toTime, setToTime] = useState('');
  const [range, setRange] = useState(() => toRange(`${today}T00:00`, `${today}T23:59`));
  const [error, setError] = useState<string | null>(null);
  /** Seçilmiş nöqtənin açarı (pointKey) */
  const [selected, setSelected] = useState<string | null>(null);

  const query = useLocationHistoryQuery({
    UserId: userId,
    TrackingGroupId: groupId,
    ...(mode === 'trip' ? { From: activeFrom, To: activeTo } : range),
  });
  const { data } = query;
  const records = useMemo(() => data?.pages.flatMap((p) => p.items) ?? [], [data]);
  const lastId = records[records.length - 1]?.id;

  const trackQuery = useLocationTrackQuery({
    userId,
    trackingGroupId: groupId,
    ...(mode !== 'trip' && { from: range.From, to: range.To }),
  });
  const track = useMemo(
    () => byTime(groupId ? (trackQuery.data ?? []) : trackOf(records)),
    [groupId, trackQuery.data, records],
  );
  /** Nöqtənin nömrəsi: 1 başlanğıc (ən köhnə), N son (ən yeni). Siyahı və xəritə eyni nömrəni göstərir */
  const numbers = useMemo(() => new Map(track.map((p, i) => [pointKey(p), i + 1])), [track]);
  // Nömrəli nişan yalnız son, başlanğıc və seçilmiş nöqtədə olur; qalanları kiçik dairədir
  const markers = useMemo<MapPoint[]>(() => {
    const chosen = selected ? track.find((p) => pointKey(p) === selected) : undefined;
    const shown = new Map([track[track.length - 1], track[0], chosen].flatMap((p) => (p ? [[pointKey(p)!, p]] : [])));
    return [...shown].map(([id, p]) => ({
      id,
      latitude: p.latitude,
      longitude: p.longitude,
      label: String(numbers.get(id)),
      title: `${numbers.get(id)} — ${formatFullDateTime(p.receivedAt)}`,
      selected: id === selected,
    }));
  }, [track, numbers, selected]);
  const selectNearest = useCallback(
    (at: MapCoordinate) => {
      const point = nearestPoint(track, at);
      if (point) setSelected(pointKey(point));
    },
    [track],
  );

  const apply = () => {
    if (!fromKey || !toKey) return setError('Başlanğıc və son tarixi seçin');
    if (!TIME_REGEX.test(fromTime) || !TIME_REGEX.test(toTime)) return setError('Saatı HH:mm formatında yazın');
    const from = `${fromKey}T${fromTime}`;
    const to = `${toKey}T${toTime}`;
    if (to < from) return setError('Son vaxt başlanğıcdan sonra olmalıdır');
    if (clamp(from) !== from || clamp(to) !== to) return setError('Aralıq ezamiyyət dövründən kənara çıxa bilməz');
    setError(null);
    setSelected(null);
    setRange(toRange(from, to));
    setMode('range');
  };

  const changeMode = (next: RouteMode) => {
    setMode(next);
    setError(null);
    setSelected(null);
    setFromKey(null);
    setFromTime('');
    setToKey(null);
    setToTime('');
    if (next === 'today') setRange(toRange(`${today}T00:00`, `${today}T23:59`));
  };

  const renderRecord = (r: LocationRecord) => {
    const key = pointKey(r);
    const number = key ? numbers.get(key) : undefined;
    const isSelected = !!number && key === selected;
    // Xəritə yoxdursa, koordinatlı hər qeyd Google Maps-də açılır
    const pressable = isMapAvailable() ? !!number : !!key;
    const color = locationState(r.status, theme).color ?? theme.status.neutral;
    const hint = recordHint(r, number);
    return (
      <View style={styles.row}>
        <View style={styles.rail}>
          <View style={[styles.dot, { borderColor: isSelected ? theme.info : color }]} />
          {r.id !== lastId && <View style={[styles.line, { backgroundColor: theme.border }]} />}
        </View>
        <Pressable
          disabled={!pressable}
          onPress={() => (isMapAvailable() ? setSelected(key) : openInMaps(r.latitude!, r.longitude!))}
          accessibilityRole={pressable ? 'button' : undefined}
          accessibilityState={{ selected: isSelected }}
          style={({ pressed }) => [
            styles.record,
            {
              backgroundColor: isSelected ? theme.brandSoft : theme.surface,
              borderColor: isSelected ? theme.info : theme.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <View style={styles.timeRow}>
            {!!number && (
              <View style={[styles.number, { backgroundColor: theme.primaryDark }]}>
                <Text style={[styles.numberText, { color: theme.onPrimary }]} allowFontScaling={false}>
                  {number}
                </Text>
              </View>
            )}
            <Text style={[styles.time, { color: theme.text }]}>{formatFullDateTime(r.receivedAt)}</Text>
          </View>
          <Badge label={r.status?.label ?? '—'} color={color} />
          {hint && <Text style={[styles.meta, { color: theme.textMuted }]}>{hint}</Text>}
        </Pressable>
      </View>
    );
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.flex, { backgroundColor: theme.background }]}>
      <BackHeader title={name ? `Marşrut: ${name}` : 'Marşrut'} />
      {records.length > 0 && isMapAvailable() && !keyboardVisible && (
        <View style={styles.padded}>
          {track.length > 0 ? (
            <AppMap
              height={MAP_HEIGHT}
              path={track}
              points={markers}
              onSelectPoint={setSelected}
              onPressPath={selectNearest}
            />
          ) : (
            <View style={[styles.mapState, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}>
              {groupId && trackQuery.isPending ? (
                <ActivityIndicator size="large" color={theme.accent} />
              ) : (
                <QueryState
                  pending={false}
                  error={trackQuery.error}
                  onRetry={trackQuery.refetch}
                  emptyText="Xəritədə göstəriləcək lokasiya yoxdur"
                />
              )}
            </View>
          )}
        </View>
      )}
      <PagedList
        query={query}
        emptyText={EMPTY_TEXT[mode]}
        countLabel="qeyd"
        onRefresh={groupId ? trackQuery.refetch : undefined}
        header={
          <View style={styles.filters}>
            <Segments<RouteMode>
              items={[
                { value: 'today', label: 'Bu gün', disabled: tripEnded },
                { value: 'trip', label: 'Ezamiyyət ərzində', disabled: !activeFrom },
              ]}
              value={mode}
              onChange={changeMode}
            />
            <DateTimeField
              label="Başlanğıc"
              value={fromKey}
              onChange={setFromKey}
              minKey={minKey}
              maxKey={maxKey}
              time={fromTime}
              onChangeTime={setFromTime}
            />
            <DateTimeField
              label="Son"
              value={toKey}
              onChange={setToKey}
              minKey={minKey}
              maxKey={maxKey}
              time={toTime}
              onChangeTime={setToTime}
              error={error}
            />
            <Button title="Göstər" onPress={apply} loading={query.isPlaceholderData} />
            {records.some(pointKey) && !isMapAvailable() && (
              <Text style={[styles.meta, { color: theme.textMuted }]}>Qeydə toxunanda yer Google Maps-də açılır.</Text>
            )}
            {records.length > 0 && (
              <Text style={[styles.listTitle, { color: theme.text }]} accessibilityRole="header">
                Lokasiya qeydləri
              </Text>
            )}
          </View>
        }
        renderItem={renderRecord}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  padded: { paddingHorizontal: spacing.lg },
  mapState: {
    height: MAP_HEIGHT,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
  },
  filters: { marginBottom: spacing.md, gap: spacing.xs },
  listTitle: { fontSize: 16, fontWeight: '700', marginTop: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  rail: { width: 14, alignItems: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, marginTop: spacing.lg },
  line: { flex: 1, width: 2, marginTop: spacing.xs, marginBottom: -spacing.md },
  record: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  number: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { fontSize: 12, fontWeight: '800' },
  time: { flexShrink: 1, fontSize: 14.5, fontWeight: '700' },
  meta: { fontSize: 12.5, lineHeight: 17 },
});
