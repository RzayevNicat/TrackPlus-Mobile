import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { type ReactElement, type ReactNode, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { getErrorMessage } from '@/api/errors';
import type { PagedQuery } from '@/api/manager/queries';
import { Button, confirmAction } from '@/components/ui';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/useTheme';
import type { GroupStatus } from '@/utils/groupStatus';

import { ActionsMenu, type MenuAction } from './ActionsMenu';

export { confirmAction };

type IconName = keyof typeof Ionicons.glyphMap;

/** Mətn dəyişməsi dayanandan sonra dəyəri qaytarır (axtarış üçün) */
export const useDebounced = (value: string, ms = 400): string => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
};

export const openInMaps = (latitude: number, longitude: number) => {
  void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`).catch(() => {});
};

/** İstifadəçi aşağı çəkəndə göstərilən yenilənmə (avtomatik yenilənmələr spinner göstərmir) */
export const usePullRefresh = (refetch: () => Promise<unknown>) => {
  const theme = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => {
    setRefreshing(true);
    void refetch().finally(() => setRefreshing(false));
  };
  return (
    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} />
  );
};

/** Tab ekranının başlığı */
export function TabHeader({ title, left, right }: { title: string; left?: ReactNode; right?: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.tabHeader}>
      {left}
      <Text style={[styles.tabTitle, { color: theme.title }]} numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

/** Üstdən açılan ekranın başlığı (geri düyməsi ilə) */
export function BackHeader({
  title,
  right,
  fallback = '/moderator/home',
}: {
  title: string;
  right?: ReactNode;
  /** Geri qayıdılacaq ekran olmayanda açılır */
  fallback?: Href;
}) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <View style={styles.backHeader}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Geri"
      >
        <Ionicons name="chevron-back" size={26} color={theme.text} />
      </Pressable>
      <Text style={[styles.backTitle, { color: theme.title }]} numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  badge,
  danger,
  disabled,
  loading,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  badge?: number;
  danger?: boolean;
  disabled?: boolean;
  /** İkonun yerində yüklənmə işarəsi; bu müddətdə toxunmaq olmur */
  loading?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label} (${badge})` : label}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: theme.surface, borderColor: theme.border, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={theme.title} />
      ) : (
        <Ionicons name={icon} size={22} color={danger ? theme.danger : theme.title} />
      )}
      {!!badge && (
        <View style={[styles.badge, { backgroundColor: theme.danger }]}>
          <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Üfüqi seçim (tab / filtr) */
export function Segments<V extends string>({
  items,
  value,
  onChange,
}: {
  items: { value: V; label: string; disabled?: boolean }[];
  /** Siyahıda olmayan dəyər: heç biri seçilməyib */
  value: V;
  onChange: (value: V) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.segments, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}>
      {items.map((s) => {
        const selected = s.value === value;
        return (
          <Pressable
            key={s.value}
            onPress={() => onChange(s.value)}
            disabled={s.disabled}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled: !!s.disabled }}
            style={[
              styles.segment,
              selected && { backgroundColor: theme.primary },
              s.disabled && styles.dim,
            ]}
          >
            <Text
              style={[styles.segmentText, { color: selected ? theme.onPrimary : theme.textMuted }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {s.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  const theme = useTheme();
  const style = [styles.card, { backgroundColor: theme.surface, borderColor: theme.border }];
  if (!onPress) return <View style={style}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [style, { opacity: pressed ? 0.85 : 1 }]}
    >
      {children}
    </Pressable>
  );
}

export function CardTitle({ children, right }: { children: string; right?: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.cardTitleRow}>
      <Text style={[styles.cardTitle, { color: theme.text }]}>{children}</Text>
      {right}
    </View>
  );
}

/** "Ad: dəyər" sətri; `note` dəyərin altında kiçik boz yazıdır, `badge` dəyəri rəngli nişan kimi göstərir */
export function InfoRow({
  label,
  value,
  color,
  note,
  badge,
}: {
  label: string;
  value?: string | null;
  color?: string;
  note?: string | null;
  badge?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: theme.textMuted }]}>{label}</Text>
      <View style={[styles.infoValueBox, badge && styles.infoBadgeBox]}>
        {badge && value ? (
          <Badge label={value} color={color ?? theme.status.neutral} />
        ) : (
          <Text style={[styles.infoValue, { color: color ?? theme.text }]}>{value || '—'}</Text>
        )}
        {!!note && <Text style={[styles.infoNote, { color: theme.textMuted }]}>{note}</Text>}
      </View>
    </View>
  );
}

export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: `${color}1F` }]}>
      <Text style={[styles.pillText, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const GROUP_STATUS_LABELS: Record<GroupStatus, string> = {
  Deactivated: 'Yeni',
  Activated: 'Aktiv',
  Finished: 'Bitmiş',
};

export function GroupStatusBadge({ status }: { status?: GroupStatus }) {
  const theme = useTheme();
  if (!status) return null;
  const color = { Deactivated: theme.status.neutral, Activated: theme.success, Finished: theme.info }[status];
  return <Badge label={GROUP_STATUS_LABELS[status]} color={color} />;
}

const NOTICE_ICONS = {
  info: 'information-circle',
  success: 'checkmark-circle',
  warning: 'warning',
  danger: 'close-circle',
} as const;

/** Rəngli məlumat sətri (portaldakı Alert) */
export function Notice({ type, text }: { type: keyof typeof NOTICE_ICONS; text: string }) {
  const theme = useTheme();
  const color = theme[type];
  return (
    <View style={[styles.notice, { backgroundColor: `${color}1F` }]} accessibilityLiveRegion="polite">
      <Ionicons name={NOTICE_ICONS[type]} size={18} color={color} />
      <Text style={[styles.noticeText, { color: theme.text }]}>{text}</Text>
    </View>
  );
}

/** Kartın altındakı kiçik düymələr */
export function ActionRow({
  actions,
  menu,
}: {
  /** Düymələrdən sonra göstərilən açılan menyu */
  menu?: { title: string; actions: MenuAction[]; loading?: boolean };
  actions: { title: string; onPress: () => void; danger?: boolean; loading?: boolean; primary?: boolean; disabled?: boolean }[];
}) {
  return (
    <View style={styles.actions}>
      {actions.map((a) => (
        <Button
          key={a.title}
          title={a.title}
          onPress={a.onPress}
          loading={a.loading}
          disabled={a.disabled}
          variant={a.danger ? 'danger' : a.primary ? 'primary' : 'secondary'}
          style={styles.action}
        />
      ))}
      {menu && <ActionsMenu {...menu} style={styles.menu} />}
    </View>
  );
}

/** Yüklənmə / xəta / boş vəziyyət */
export function QueryState({
  pending,
  error,
  onRetry,
  emptyText,
}: {
  pending: boolean;
  error: unknown;
  onRetry: () => void;
  emptyText: string;
}) {
  const theme = useTheme();
  if (pending) return <ActivityIndicator size="large" color={theme.accent} style={styles.state} />;
  if (error) {
    return (
      <View style={styles.state}>
        <Text style={[styles.message, { color: theme.danger }]}>{getErrorMessage(error)}</Text>
        <Button title="Yenidən cəhd et" onPress={onRetry} />
      </View>
    );
  }
  return <Text style={[styles.message, styles.state, { color: theme.textMuted }]}>{emptyText}</Text>;
}

/** Səhifələnmiş siyahı: aşağı sürüşdükcə növbəti səhifə yüklənir */
export function PagedList<T extends { id: string }>({
  query,
  renderItem,
  emptyText,
  countLabel,
  header,
  onRefresh,
}: {
  query: PagedQuery<T>;
  renderItem: (item: T) => ReactElement;
  emptyText: string;
  /** "Cəmi N <countLabel>" */
  countLabel: string;
  header?: ReactElement;
  /** Siyahı aşağı çəkiləndə onunla birlikdə yenilənən sorğu */
  onRefresh?: () => Promise<unknown>;
}) {
  const theme = useTheme();
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const total = query.data?.pages[0]?.meta?.totalItems;
  const refreshControl = usePullRefresh(() => Promise.all([query.refetch(), onRefresh?.()]));
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => renderItem(item)}
      contentContainerStyle={styles.list}
      style={query.isPlaceholderData && styles.dim}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <QueryState pending={query.isPending} error={query.error} onRetry={query.refetch} emptyText={emptyText} />
      }
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <ActivityIndicator color={theme.accent} />
        ) : items.length > 0 && total !== undefined ? (
          <Text style={[styles.total, { color: theme.textMuted }]}>
            Cəmi {total} {countLabel}
          </Text>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  tabHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  tabTitle: { flex: 1, fontSize: 26, fontWeight: '800', letterSpacing: -0.4 },
  backHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    marginVertical: spacing.sm,
  },
  backTitle: { flex: 1, fontSize: 20, fontWeight: '800' },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  segments: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.md, padding: 3, marginBottom: spacing.md },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 4, borderRadius: radius.md - 3 },
  segmentText: { fontSize: 14, fontWeight: '700' },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, marginBottom: spacing.md },
  cardTitleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: '700' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  infoLabel: { fontSize: 13.5 },
  infoValueBox: { flex: 1 },
  infoBadgeBox: { alignItems: 'flex-end' },
  infoNote: { fontSize: 12, marginTop: 2, textAlign: 'right' },
  infoValue: { fontSize: 14, fontWeight: '600', textAlign: 'right' },
  pill: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 3 },
  pillText: { fontSize: 12, fontWeight: '700' },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  noticeText: { flex: 1, fontSize: 13.5, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  menu: { flexGrow: 1, minWidth: '30%' },
  action: { flexGrow: 1, minWidth: '30%', height: 42, paddingHorizontal: spacing.sm },
  state: { marginTop: spacing.xxl, textAlign: 'center', gap: spacing.lg },
  message: { fontSize: 15, textAlign: 'center' },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  dim: { opacity: 0.5 },
  total: { textAlign: 'center', fontSize: 13 },
});
