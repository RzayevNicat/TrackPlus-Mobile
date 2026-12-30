import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { withTimeout } from '@/utils/withTimeout';

import { ApiError, isMemberNotAllowed } from '../errors';
import { accountApi, batchesApi, employeesApi, groupsApi, locationsApi, missedApi, questionsApi } from './service';
import {
  LiveRequestStatus,
  type CurrentLocation,
  type LiveLocationRequest,
  type LocationHistoryFilter,
  type LocationTrackFilter,
  type MissedUpdateFilter,
  type PageParams,
  type Paginated,
  type QuestionAssignmentFilter,
  type TrackingGroup,
  type TrackingGroupFilter,
  type TrackingGroupMember,
  type TripGroup,
} from './types';

/** Canlı lokasiya ekranının yenilənmə intervalı (portaldakı kimi) */
const LIVE_REFETCH_MS = 15_000;
/** Canlı lokasiya sorğusunun nəticəsi bu intervalla yoxlanılır */
const LIVE_REQUEST_POLL_MS = 2_500;
/** Qrupun lokasiyaları və bildirişlərin yenilənmə intervalı (portaldakı kimi) */
export const TRACKING_REFETCH_MS = 30_000;
/** Qrup detalları (üzvlər, tarixlər) nadir dəyişir: bu müddətdə təkrar sorğulanmır (portaldakı kimi) */
const GROUP_DETAILS_STALE_MS = 5 * 60_000;
const PAGE_SIZE = 20;

/** Dəyişiklikdən sonra yenilənməli sorğular prefikslə tapılır */
export const managerKeys = {
  me: ['manager', 'me'],
  company: ['manager', 'company'],
  employees: ['manager', 'employees'],
  groups: ['manager', 'groups'],
  locations: ['manager', 'locations'],
  missed: ['manager', 'missed'],
  batches: ['manager', 'batches'],
  /** SİLİNMƏLİ (portalda artıq yoxdur) */
  questions: ['manager', 'questions'],
  assignments: ['manager', 'assignments'],
  answers: ['manager', 'answers'],
  meta: ['manager', 'meta'],
} as const;

/** Bir qrupun detalı */
export const groupDetailKey = (id: string) => [...managerKeys.groups, 'detail', id] as const;

/* ------------------------------------ Köməkçilər ----------------------------------- */

const subscribeAppState = (cb: () => void) => {
  const sub = AppState.addEventListener('change', cb);
  return () => sub.remove();
};
const useAppActive = () => useSyncExternalStore(subscribeAppState, () => AppState.currentState !== 'background');

/** Vaxtaşırı yenilənmə yalnız ekran görünəndə işləyir; ekrana / tətbiqə qayıdanda dərhal yenilənir */
const useScreenActive = () => {
  const focused = useIsFocused();
  const appActive = useAppActive();
  return focused && appActive;
};

const useRefetchOnReturn = (active: boolean, enabled: boolean, refetch: () => unknown) => {
  const previous = useRef(active);
  useEffect(() => {
    if (enabled && active && !previous.current) void refetch();
    previous.current = active;
  }, [active, enabled, refetch]);
};

/** `intervalMs` false: vaxtaşırı yenilənmir, yalnız ekrana / tətbiqə qayıdanda */
const useLiveQuery = <T>(
  queryKey: QueryKey,
  queryFn: () => Promise<T>,
  intervalMs: number | false,
  enabled = true,
) => {
  const active = useScreenActive();
  const query = useQuery({
    queryKey,
    queryFn,
    enabled,
    refetchInterval: active ? intervalMs : false,
  });
  useRefetchOnReturn(active, enabled, query.refetch);
  return query;
};

const usePagedQuery = <T>(
  queryKey: QueryKey,
  fetchPage: (page: PageParams) => Promise<Paginated<T>>,
  options: { pageSize?: number; intervalMs?: number; enabled?: boolean } = {},
) => {
  const { pageSize = PAGE_SIZE, intervalMs, enabled = true } = options;
  const active = useScreenActive();
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage({ Page: pageParam, PageSize: pageSize }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta?.hasNext ? last.meta.page + 1 : undefined),
    placeholderData: keepPreviousData,
    refetchInterval: intervalMs && active ? intervalMs : false,
    enabled,
  });
  useRefetchOnReturn(active, enabled, query.refetch);
  return query;
};

export type PagedQuery<T> = ReturnType<typeof usePagedQuery<T>>;

/** 918: qrup artıq aktivdir, 922: qrup bitib. Ekrandakı status köhnəlib, qruplar yenidən yüklənir */
const GROUP_STATUS_CONFLICTS = [918, 922];

/** Redaktədən sonra yeni məlumat ən çox bu qədər gözlənilir: şəbəkə zəifdirsə pəncərə açıq qalmasın */
const FRESH_DATA_WAIT_MS = 5_000;

/**
 * Yazma əməliyyatı: uğurlu olarsa göstərilən prefikslərdəki sorğular yenilənir.
 * `waitFor` redaktə pəncərəsinin doldurulduğu sorğudur: pəncərə o yenilənəndən sonra bağlanır ki, dərhal
 * yenidən açılanda köhnə dəyərlər görünməsin.
 */
export const useManagerMutation = <V = void>(
  mutationFn: (variables: V) => Promise<string>,
  invalidate: QueryKey[],
  waitFor?: QueryKey,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      invalidate.forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
      if (!waitFor) return;
      // Yuxarıda başlayan sorğunu gözləyir, ikincisini göndərmir. Yazma uğurludur: yenilənmə alınmasa da pəncərə bağlanır
      const fresh = queryClient.refetchQueries({ queryKey: waitFor, type: 'active' }, { cancelRefetch: false });
      await withTimeout(fresh, FRESH_DATA_WAIT_MS).catch(() => undefined);
    },
    onError: (error) => {
      if (error instanceof ApiError && GROUP_STATUS_CONFLICTS.some((code) => error.is(code))) {
        void queryClient.invalidateQueries({ queryKey: managerKeys.groups });
      }
      // İşçi siyahısı köhnəlib: seçim yenidən yüklənir
      if (isMemberNotAllowed(error)) {
        void queryClient.invalidateQueries({ queryKey: managerKeys.employees });
      }
    },
  });
};

/* -------------------------------------- Hesab -------------------------------------- */

export const useMeQuery = () => useQuery({ queryKey: managerKeys.me, queryFn: accountApi.me });
export const useCompanyQuery = () => useQuery({ queryKey: managerKeys.company, queryFn: accountApi.company });
export const useBusinessActivitiesQuery = () =>
  useQuery({
    queryKey: [...managerKeys.meta, 'activities'],
    queryFn: accountApi.businessActivities,
    staleTime: Infinity,
  });
export const useBuildingTypesQuery = () =>
  useQuery({
    queryKey: [...managerKeys.meta, 'building-types'],
    queryFn: accountApi.buildingTypes,
    staleTime: Infinity,
  });

/* ------------------------------------- İşçilər ------------------------------------- */

export const useEmployeesQuery = (enabled = true) =>
  useQuery({ queryKey: managerKeys.employees, queryFn: employeesApi.list, enabled });

/** Rolların adları backend-dən gəlir */
export const useRolesQuery = () =>
  useQuery({ queryKey: [...managerKeys.meta, 'roles'], queryFn: employeesApi.roles, staleTime: Infinity });

/** Qrupa üzv seçimi üçün: moderator, direktor və deaktiv işçilər gəlmir */
export const useGroupCandidatesQuery = (enabled = true) =>
  useQuery({
    queryKey: [...managerKeys.employees, 'for-group'],
    queryFn: employeesApi.listForGroup,
    enabled,
  });

/* ----------------------------------- Lokasiyalar ----------------------------------- */

/** Ana səhifə və İzləmə: vaxtaşırı yenilənmir ("Yenilə" düyməsi və ya aşağı çəkməklə). Qrup detalında `intervalMs` verilir */
export const useCurrentLocationsQuery = (
  groupId?: string,
  { enabled = true, intervalMs = false }: { enabled?: boolean; intervalMs?: number | false } = {},
) =>
  useLiveQuery(
    [...managerKeys.locations, 'current', groupId ?? null],
    () => locationsApi.current(groupId),
    intervalMs,
    enabled,
  );

export const useCurrentLocationQuery = (userId: string) =>
  useLiveQuery(
    [...managerKeys.locations, 'live', userId],
    () => locationsApi.currentOf(userId),
    LIVE_REFETCH_MS,
    !!userId,
  );

/** Canlı lokasiya sorğusunun vəziyyəti: cavab gələnə qədər vaxtaşırı yoxlanılır */
export const useLiveRequestQuery = (request: LiveLocationRequest | null) => {
  const active = useScreenActive();
  return useQuery({
    queryKey: [...managerKeys.locations, 'live-request', request?.id],
    queryFn: () => locationsApi.liveRequest(request!.id),
    enabled: request?.status.value === LiveRequestStatus.Waiting,
    refetchInterval: ({ state }) =>
      active && (state.data?.status.value ?? LiveRequestStatus.Waiting) === LiveRequestStatus.Waiting
        ? LIVE_REQUEST_POLL_MS
        : false,
  });
};

export const useLocationHistoryQuery = (filter: LocationHistoryFilter) =>
  usePagedQuery([...managerKeys.locations, 'history', filter], (page) => locationsApi.history(filter, page), {
    pageSize: 50,
    enabled: !!filter.UserId,
  });

/** Marşrut xəttinin nöqtələri; siyahı kimi ekrana qayıdanda yenilənir. Qrupsuz sorğu göndərilmir */
export const useLocationTrackQuery = (filter: LocationTrackFilter) => {
  const enabled = !!filter.userId && !!filter.trackingGroupId;
  const query = useQuery({
    queryKey: [...managerKeys.locations, 'track', filter],
    queryFn: () => locationsApi.track(filter),
    enabled,
  });
  useRefetchOnReturn(useScreenActive(), enabled, query.refetch);
  return query;
};

/**
 * Bitmiş qrupun üzvlərinin son lokasiyaları (hər üzv üçün tarixçədən). Artıq dəyişmədiyi üçün vaxtaşırı yenilənmir.
 * Status verilmir: işçi izlənmir, pin solğun göstərilir. Lokasiyası olmayan üzv də siyahıda qalır.
 */
export const useGroupLastLocationsQuery = (groupId: string, members: TrackingGroupMember[], enabled: boolean) =>
  useQuery({
    queryKey: [...managerKeys.locations, 'last', groupId, members.map((m) => m.userId)],
    queryFn: () => Promise.all(members.map((m) => locationsApi.lastReceived(groupId, m.userId))),
    enabled,
    staleTime: Infinity,
    select: (records) =>
      members.map((m, i): CurrentLocation => {
        const record = records[i];
        return {
          userId: m.userId,
          fullName: m.fullName,
          phoneNumber: m.phoneNumber,
          intervalMinutes: m.locationUpdateIntervalMinutes,
          latitude: record?.latitude ?? null,
          longitude: record?.longitude ?? null,
          recordedAt: null,
          receivedAt: record?.receivedAt ?? null,
          lastSeenAt: record?.receivedAt ?? null,
          nextExpectedAt: null,
          status: null,
        };
      }),
  });

/* ------------------------------- Buraxılmış lokasiyalar ------------------------------ */

export const useMissedUpdatesQuery = (filter: MissedUpdateFilter) =>
  usePagedQuery([...managerKeys.missed, 'list', filter], (page) => missedApi.list(filter, page), {
    intervalMs: TRACKING_REFETCH_MS,
  });

export const useUnseenCountQuery = (enabled: boolean) =>
  useLiveQuery([...managerKeys.missed, 'unseen'], missedApi.unseenCount, TRACKING_REFETCH_MS, enabled);

/* ------------------------------------- Qruplar ------------------------------------- */

export const useGroupsQuery = (filter: TrackingGroupFilter) =>
  usePagedQuery([...managerKeys.groups, 'list', filter], (page) => groupsApi.list(filter, page));

const tripByUser = (groups: TrackingGroup[]): Map<string, TripGroup> =>
  new Map(groups.flatMap((g) => (g.members ?? []).map((m) => [m.userId, g] as const)));

/** Seçim siyahısı üçün qruplar */
export const useGroupOptionsQuery = (onlyActive = false) =>
  useQuery({
    queryKey: [...managerKeys.groups, 'all', onlyActive],
    queryFn: () => groupsApi.all(onlyActive ? { Status: 'Activated' } : {}),
    // Qruplara icazə yoxdursa filtr sadəcə gizlənir
    meta: { silentError: (e) => e instanceof ApiError && e.code === 'FORBIDDEN' },
  });

export const useActiveGroupCountQuery = (enabled: boolean) =>
  useQuery({ queryKey: [...managerKeys.groups, 'active-count'], queryFn: groupsApi.activeCount, enabled });

export const useTrackingGroupQuery = (id: string) =>
  useQuery({ queryKey: groupDetailKey(id), queryFn: () => groupsApi.detail(id), enabled: !!id });

/** Aktiv qrupların üzvləri: işçinin qrupunun adı və ezamiyyət tarixləri üçün */
export const useTripGroupsQuery = (groupIds: string[]) =>
  useQuery({
    queryKey: [...managerKeys.groups, 'active-details', groupIds],
    queryFn: () => Promise.all(groupIds.map(groupsApi.detail)),
    enabled: groupIds.length > 0,
    staleTime: GROUP_DETAILS_STALE_MS,
    placeholderData: keepPreviousData,
    select: tripByUser,
  });

/* ------------------------------------- Suallar ------------------------------------- */

export const useBatchesQuery = (search?: string) =>
  usePagedQuery([...managerKeys.batches, 'list', search ?? null], (page) => batchesApi.list(search, page));

export const useBatchOptionsQuery = () =>
  useQuery({ queryKey: [...managerKeys.batches, 'all'], queryFn: batchesApi.all });

export const useBatchQuery = (id: string) =>
  useQuery({ queryKey: [...managerKeys.batches, 'detail', id], queryFn: () => batchesApi.detail(id) });

// SİLİNMƏLİ (portalda artıq yoxdur): useQuestionsQuery, useQuestionOptionsQuery

export const useQuestionsQuery = (search?: string) =>
  usePagedQuery([...managerKeys.questions, 'list', search ?? null], (page) => questionsApi.list(search, page));

export const useQuestionOptionsQuery = () =>
  useQuery({ queryKey: [...managerKeys.questions, 'all'], queryFn: questionsApi.all });

export const useFrequenciesQuery = () =>
  useQuery({ queryKey: [...managerKeys.meta, 'frequencies'], queryFn: questionsApi.frequencies, staleTime: Infinity });

export const useAssignmentsQuery = (filter: QuestionAssignmentFilter) =>
  usePagedQuery([...managerKeys.assignments, filter], (page) => batchesApi.assignments(filter, page));

/** Üzvün sual günləri: hamısı bir sorğuda gəlir, siyahı komponenti üçün tək səhifə kimi verilir */
export const useQuestionDaysQuery = (groupId: string, userId: string) =>
  usePagedQuery([...managerKeys.answers, groupId, userId], async ({ Page }) => {
    const items = (await questionsApi.days(groupId, userId)).map((day) => ({ ...day, id: day.occurrenceId }));
    return {
      items,
      meta: {
        page: Page,
        pageSize: items.length,
        totalItems: items.length,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      },
    };
  });
