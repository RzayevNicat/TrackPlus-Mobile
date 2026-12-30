import { Ionicons } from '@expo/vector-icons';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TurboModuleRegistry, View } from 'react-native';
import type MapViewType from 'react-native-maps';

import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';

import { pinGeometry, tiltAngles, type MapViewport } from './pinTilt';

type Maps = typeof import('react-native-maps');

export interface MapPoint {
  id: string;
  latitude: number;
  longitude: number;
  title?: string;
  description?: string;
  /** Nişanın üstündəki qısa mətn: işçinin baş hərfi və ya marşrut nöqtəsinin nömrəsi */
  label?: string;
  /** Vaxtında gəlməyən lokasiya solğun göstərilir */
  dimmed?: boolean;
  selected?: boolean;
}

export interface MapCoordinate {
  latitude: number;
  longitude: number;
}

/** Bakı */
const DEFAULT_REGION = { latitude: 40.4093, longitude: 49.8671, latitudeDelta: 0.35, longitudeDelta: 0.35 };
const POINT_DELTA = 0.01;
/** Marşrut: portaldakı zoom 13-ə uyğun */
const ROUTE_DELTA = 0.05;
/** Xəttin görünməyən toxunma sahəsinin eni */
const PATH_TOUCH_WIDTH = 18;

/**
 * react-native-maps native moduldur: köhnə build-də olmaya bilər, Android-də isə API açarı olmadan tətbiq çökür.
 * Ona görə əvvəlcə yoxlanılır; mümkün deyilsə xəritə əvəzinə izah göstərilir.
 */
let maps: Maps | null | undefined;
const loadMaps = (): Maps | null => {
  if (maps !== undefined) return maps;
  maps = null;
  const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  const hasKey = Platform.OS !== 'android' || isExpoGo || Constants.expoConfig?.extra?.hasGoogleMapsKey === true;
  if (Platform.OS === 'web' || !hasKey || !TurboModuleRegistry.get('RNMapsAirModule')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    maps = require('react-native-maps') as Maps;
  } catch {
    maps = null;
  }
  return maps;
};

export const isMapAvailable = () => loadMaps() !== null;

const regionOf = (points: MapPoint[], minDelta = POINT_DELTA) => {
  if (!points.length) return DEFAULT_REGION;
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.4, minDelta),
    longitudeDelta: Math.max((maxLng - minLng) * 1.4, minDelta),
  };
};

interface Props {
  /** Marşrutda yalnız nişanı görünən nöqtələr, birincisi ən yenidir */
  points: MapPoint[];
  /** Marşrut xəttinin bütün nöqtələri, köhnədən yeniyə */
  path?: MapCoordinate[];
  /** Marşrut xəttinə və ya onun nöqtəsinə toxunulan yer */
  onPressPath?: (at: MapCoordinate) => void;
  height?: number;
  onSelectPoint?: (id: string) => void;
  /** Xəritəyə toxunanda və ya nişan sürüşdürüləndə koordinat seçilir (ünvan redaktəsi) */
  onPick?: (latitude: number, longitude: number) => void;
}

/** Android nişanı şəkil kimi saxlayır: görünüşü dəyişəndən sonra qısa müddət yenidən çəkilir */
const useRedraw = (look: string): boolean => {
  const [drawn, setDrawn] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setDrawn(look), 700);
    return () => clearTimeout(timer);
  }, [look]);
  return drawn !== look;
};

/** Seçilmiş nöqtənin yazısı və onunla pinin arası */
const TITLE_HEIGHT = 28;
const TITLE_GAP = 18;
/** Xəttin rəngində kənarı olan ağ dairə */
const ROUTE_DOT = require('@/assets/route-dot.png') as number;

const PIN = { fill: '#EA4335', outline: '#B31412', text: '#1f1f1f' };

/** Pinin aşağı hissəsi. Yeri `left/top` ilə yox, transform ilə verilir: Android nişanın şəklini uşaqların
 *  fırlanmamış yerinə görə böyüdür, onda pinin ucu koordinatdan sürüşərdi. */
function PinTail({
  shape,
  angle,
  color,
}: {
  shape: { x: number; y: number; halfWidth: number; height: number };
  angle: number;
  color: string;
}) {
  return (
    <View
      style={[
        styles.pinTail,
        {
          borderLeftWidth: shape.halfWidth,
          borderRightWidth: shape.halfWidth,
          borderTopWidth: shape.height,
          borderTopColor: color,
          transform: [{ translateX: shape.x }, { translateY: shape.y }, { rotate: `${angle}deg` }],
        },
      ]}
    />
  );
}

/** İşçi pini: ucu koordinatdadır, `angle` qədər yana əyilir, hərf düz qalır */
function EmployeePin({ lib, point, angle, onPress }: { lib: Maps; point: MapPoint; angle: number; onPress?: () => void }) {
  const { Marker } = lib;
  const redraw = useRedraw(`${point.label}|${angle}`);
  const { width, height, tip, head, outer, inner } = pinGeometry(angle);
  return (
    <Marker
      coordinate={{ latitude: point.latitude, longitude: point.longitude }}
      title={point.title}
      description={point.description}
      opacity={point.dimmed ? 0.5 : 1}
      anchor={{ x: tip.x / width, y: tip.y / height }}
      // Apple Maps anchor-u tanımır: nişanın mərkəzi koordinata nisbətən sürüşdürülür
      centerOffset={{ x: width / 2 - tip.x, y: height / 2 - tip.y }}
      calloutAnchor={{ x: (head.x + head.size / 2) / width, y: 0 }}
      tracksViewChanges={redraw}
      onPress={onPress}
    >
      <View collapsable={false} style={{ width, height }}>
        <PinTail shape={outer} angle={angle} color={PIN.outline} />
        <View style={[styles.pinHead, { left: head.x, top: head.y, width: head.size, height: head.size }]} />
        <PinTail shape={inner} angle={angle} color={PIN.fill} />
        <View style={[styles.pinLetterBox, { left: head.x, top: head.y, width: head.size, height: head.size }]}>
          <Text style={styles.pinLetter} allowFontScaling={false}>
            {point.label}
          </Text>
        </View>
      </View>
    </Marker>
  );
}

/**
 * Marşrutun hər nöqtəsində ağ içli kiçik dairə. Nöqtə çox ola bilər: hamısı eyni şəkli işlədir
 * (hər biri ayrıca çəkilmir) və nöqtə seçiləndə yenidən qurulmur.
 */
const RouteDots = memo(function RouteDots({
  lib,
  path,
  onPress,
}: {
  lib: Maps;
  path: MapCoordinate[];
  onPress: (at: MapCoordinate) => void;
}) {
  const { Marker } = lib;
  return path.map(({ latitude, longitude }, i) => (
    <Marker
      key={i}
      coordinate={{ latitude, longitude }}
      image={ROUTE_DOT}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={1}
      tracksViewChanges={false}
      onPress={() => onPress({ latitude, longitude })}
    />
  ));
});

/** Marşrut nöqtəsinin nömrəsi yazılmış nişan */
function LabelMarker({
  lib,
  point,
  onPress,
}: {
  lib: Maps;
  point: MapPoint;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const { Marker } = lib;
  const color = point.selected ? theme.success : theme.danger;
  const redraw = useRedraw(`${point.label}|${color}`);

  return (
    <Marker
      coordinate={{ latitude: point.latitude, longitude: point.longitude }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={point.selected ? 3 : 2}
      tracksViewChanges={redraw}
      onPress={onPress}
    >
      <View collapsable={false} style={[styles.pin, { backgroundColor: color }]}>
        <Text style={styles.pinText} allowFontScaling={false}>
          {point.label}
        </Text>
      </View>
    </Marker>
  );
}

/** Seçilmiş nöqtənin pinin üstündə açıq qalan yazısı: "5 — 23.12.2026, 13:00" */
function PointTitle({ lib, point }: { lib: Maps; point: MapPoint }) {
  const theme = useTheme();
  const { Marker } = lib;
  const redraw = useRedraw(`${point.title}|${theme.mode}`);
  return (
    <Marker
      coordinate={{ latitude: point.latitude, longitude: point.longitude }}
      anchor={{ x: 0.5, y: 1 }}
      // Apple Maps anchor-u tanımır
      centerOffset={{ x: 0, y: -(TITLE_HEIGHT + TITLE_GAP) / 2 }}
      zIndex={4}
      tappable={false}
      tracksViewChanges={redraw}
    >
      <View collapsable={false} style={styles.titleBox}>
        <View style={[styles.title, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.titleText, { color: theme.text }]} allowFontScaling={false} numberOfLines={1}>
            {point.title}
          </Text>
        </View>
      </View>
    </Marker>
  );
}

export function AppMap({ points, path, onPressPath, height = 260, onSelectPoint, onPick }: Props) {
  const route = !!path;
  const theme = useTheme();
  const lib = loadMaps();
  const ref = useRef<MapViewType>(null);

  // Kamera yalnız nöqtələrin tərkibi və ya seçim dəyişəndə hərəkət edir: hər yenilənmə istifadəçinin baxdığı yeri pozmasın
  const selected = points.find((p) => p.selected);
  // Marşrutda (portaldakı kimi) seçilmiş, seçim yoxdursa ən yeni nöqtə mərkəzdədir; digərlərində bütün nöqtələr görünür
  const focus = selected ?? (route || points.length === 1 ? points[0] : undefined);
  const focusKey = focus ? `one:${focus.id}` : points.map((p) => p.id).join('|');
  const target = useMemo(
    () => regionOf(focus ? [focus] : points, route ? ROUTE_DELTA : POINT_DELTA),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [focusKey],
  );
  const single = !!focus;
  const hasPoints = points.length > 0;
  useEffect(() => {
    if (!hasPoints) return;
    // Bir nöqtəyə keçəndə istifadəçinin seçdiyi yaxınlaşdırma saxlanılır
    if (single) {
      ref.current?.animateCamera(
        { center: { latitude: target.latitude, longitude: target.longitude } },
        { duration: 400 },
      );
    } else ref.current?.animateToRegion(target, 400);
  }, [target, single, hasPoints]);

  // Üst-üstə düşən işçi pinləri: yaxınlaşdırma dəyişib dayananda yenidən hesablanır
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [view, setView] = useState<Pick<MapViewport, 'region' | 'heading'> | null>(null);
  const angles = useMemo(
    () => (route ? null : tiltAngles(points, { region: target, heading: 0, ...view, ...size })),
    [route, points, target, view, size],
  );
  const onRegionChange = async (region: MapViewport['region']) => {
    const camera = await ref.current?.getCamera().catch(() => null);
    setView({ region, heading: camera?.heading ?? 0 });
  };

  // Apple Maps nişana toxunuşu altındakı xəttə də ötürür: nişan seçilibsə, xəttin seçimi onu əvəz etməsin
  const markerPressedAt = useRef(0);
  const pressDot = useCallback(
    (at: MapCoordinate) => {
      markerPressedAt.current = Date.now();
      onPressPath?.(at);
    },
    [onPressPath],
  );
  const pressPath = (at: MapCoordinate | undefined) => {
    if (at && Date.now() - markerPressedAt.current > 500) onPressPath?.(at);
  };

  if (!lib) {
    return (
      <View style={[styles.fallback, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}>
        <Ionicons name="map-outline" size={24} color={theme.textMuted} />
        <Text style={[styles.fallbackText, { color: theme.textMuted }]}>
          Xəritə açarı əlavə olunmayıb. Lokasiyaları Google Maps-də aça bilərsiniz.
        </Text>
      </View>
    );
  }

  const { default: MapView, Marker, Polyline } = lib;
  return (
    <View
      style={[styles.box, { height, borderColor: theme.border }]}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
    >
      <MapView
        ref={ref}
        style={StyleSheet.absoluteFill}
        initialRegion={target}
        userInterfaceStyle={theme.mode}
        // Öz lokasiyamız heç vaxt istənmir
        showsUserLocation={false}
        toolbarEnabled={false}
        onRegionChangeComplete={route || points.length < 2 ? undefined : (region) => void onRegionChange(region)}
        onPress={onPick && ((e) => onPick(e.nativeEvent.coordinate.latitude, e.nativeEvent.coordinate.longitude))}
      >
        {path && path.length > 1 && <Polyline coordinates={path} strokeColor={theme.primary} strokeWidth={4} />}
        {/* Nazik xəttə barmaqla düşmək çətindir: üstündə görünməyən enli xətt toxunuşu tutur */}
        {path && path.length > 1 && onPressPath && (
          <Polyline
            coordinates={path}
            strokeColor="rgba(0,0,0,0.01)"
            strokeWidth={PATH_TOUCH_WIDTH}
            zIndex={1}
            tappable
            onPress={(e) => pressPath(e.nativeEvent.coordinate)}
          />
        )}
        {path && <RouteDots lib={lib} path={path} onPress={pressDot} />}
        {points.map((p) => {
          const press =
            onSelectPoint &&
            (() => {
              markerPressedAt.current = Date.now();
              onSelectPoint(p.id);
            });
          if (p.label && route) return <LabelMarker key={p.id} lib={lib} point={p} onPress={press} />;
          if (p.label) {
            return <EmployeePin key={p.id} lib={lib} point={p} angle={angles?.get(p.id) ?? 0} onPress={press} />;
          }
          return (
            <Marker
              key={p.id}
              coordinate={{ latitude: p.latitude, longitude: p.longitude }}
              title={p.title}
              description={p.description}
              opacity={p.dimmed ? 0.5 : 1}
              pinColor={p.selected ? theme.success : theme.danger}
              onPress={press}
              draggable={!!onPick}
              onDragEnd={
                onPick && ((e) => onPick(e.nativeEvent.coordinate.latitude, e.nativeEvent.coordinate.longitude))
              }
            />
          );
        })}
        {route && selected && <PointTitle key={`title:${selected.id}`} lib={lib} point={selected} />}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden', marginBottom: spacing.md },
  pin: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  pinTail: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  pinHead: {
    position: 'absolute',
    borderRadius: 15,
    borderWidth: 1,
    backgroundColor: PIN.fill,
    borderColor: PIN.outline,
  },
  pinLetterBox: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pinLetter: { color: PIN.text, fontSize: 14, fontWeight: '700' },
  pinText: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
  // Aşağıdakı boşluq yazını pinin üstünə qaldırır
  titleBox: { height: TITLE_HEIGHT + TITLE_GAP, alignItems: 'center' },
  title: {
    height: TITLE_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  titleText: { fontSize: 12.5, fontWeight: '700' },
  fallback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  fallbackText: { flex: 1, fontSize: 13.5, lineHeight: 19 },
});
