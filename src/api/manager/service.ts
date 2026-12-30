/** Moderator / direktor sorğuları. Yazma əməliyyatları server mesajını qaytarır. */
import { API_CONFIG } from '@/config';
import { toGroupStatus } from '@/utils/groupStatus';

import { http, request } from '../client';
import { ApiError, isMemberNotAllowed, withFirstError } from '../errors';
import { LocationStatus } from '../locations';
import type {
  BusinessActivity,
  CompanyDetail,
  CompanyDetailUpdate,
  CompanyUser,
  CompanyUserCreate,
  CorporateMe,
  CorporateMeUpdate,
  CurrentLocation,
  LiveLocationRequest,
  LocationHistoryFilter,
  LocationRecord,
  LocationTrackFilter,
  MetaDataOption,
  MissedUpdate,
  MissedUpdateFilter,
  PageParams,
  Paginated,
  Question,
  QuestionAssign,
  QuestionAssignment,
  QuestionAssignmentFilter,
  QuestionBatch,
  QuestionBatchCreate,
  QuestionBatchDetail,
  QuestionDay,
  QuestionGroupStatus,
  ShiftBody,
  TrackPoint,
  TrackingGroup,
  TrackingGroupActivate,
  TrackingGroupCreate,
  TrackingGroupFilter,
  TrackingGroupMembersAdd,
  TrackingGroupPeriodUpdate,
  TrackingGroupUpdate,
} from './types';

const url = API_CONFIG.manager;

type Method = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const send = async (method: Method, path: string, data?: unknown, params?: object): Promise<string> =>
  (await request({ url: path, method, data, params })).message;

const getList = async <T>(path: string, params?: object): Promise<T[]> =>
  (await http.get<T[] | null>(path, { params })) ?? [];

/** Boş (undefined) filtrlər axios tərəfindən sorğudan çıxarılır */
const getPage = async <T>(path: string, filter: object, page: PageParams): Promise<Paginated<T>> => {
  const data = await http.get<Paginated<T> | null>(path, { params: { ...filter, ...page } });
  return (
    data ?? {
      items: [],
      meta: {
        page: page.Page,
        pageSize: page.PageSize,
        totalItems: 0,
        totalPages: 0,
        hasNext: false,
        hasPrevious: false,
      },
    }
  );
};

/** Seçim siyahıları üçün hamısı bir sorğuda (portalda olduğu kimi) */
const ALL: PageParams = { Page: 1, PageSize: 1000 };

export const accountApi = {
  me: () => http.get<CorporateMe>(url.me),
  updateMe: (data: CorporateMeUpdate) => send('PUT', url.me, data),
  company: () => http.get<CompanyDetail>(url.myCompany),
  updateCompany: (data: CompanyDetailUpdate) => send('PUT', url.myCompany, data),
  businessActivities: () => getList<BusinessActivity>(url.businessActivities),
  buildingTypes: () => getList<MetaDataOption>(url.buildingTypes),
};

export const employeesApi = {
  /** Səhifələnmir */
  list: () => getList<CompanyUser>(url.companyUsers),
  /** Yalnız qrupa əlavə oluna bilənlər: aktiv, moderator və direktor olmayan */
  async listForGroup(): Promise<CompanyUser[]> {
    const users = await getList<CompanyUser>(url.companyUsers, { forGroupMembers: true });
    // Backend özü süzür; parametri tanımayan köhnə versiya üçün burada da yoxlanılır
    return users.filter((u) => u.isActive && !u.isModerator && !u.isDirector);
  },
  roles: () => getList<MetaDataOption>(url.roles),
  add: (data: CompanyUserCreate) => send('POST', url.addCompanyUser, data),
  setActive: (id: string, isActive: boolean) => send('PATCH', url.userActiveStatus(id), { isActive }),
};

export const locationsApi = {
  current: (trackingGroupId?: string) => getList<CurrentLocation>(url.currentLocations, { trackingGroupId }),
  currentOf: (userId: string) => http.get<CurrentLocation | null>(url.currentLocation(userId)),
  history: (filter: LocationHistoryFilter, page: PageParams) =>
    getPage<LocationRecord>(url.locationHistory, filter, page),
  /** Marşrut xəttinin bütün nöqtələri (bir sorğuda, səhifələnmir) */
  track: (filter: LocationTrackFilter) => getList<TrackPoint>(url.locationTrack, filter),
  /**
   * İşçinin qrupdakı ən son qəbul olunmuş lokasiyası (bitmiş qrup üçün: orada `current` boş qayıdır).
   * Tarixçənin sıralama istiqaməti ilk iki qeyddən bilinir: köhnədən yeniyədirsə, son səhifə götürülür.
   */
  async lastReceived(trackingGroupId: string, userId: string): Promise<LocationRecord | null> {
    const filter: LocationHistoryFilter = {
      UserId: userId,
      TrackingGroupId: trackingGroupId,
      Status: LocationStatus.Received,
    };
    const { items, meta } = await locationsApi.history(filter, { Page: 1, PageSize: 2 });
    const [first, second] = items;
    if (!first) return null;
    if (!second || (first.receivedAt ?? '') >= (second.receivedAt ?? '')) return first;
    if (meta.totalPages <= 1) return second;
    const last = await locationsApi.history(filter, { Page: meta.totalPages, PageSize: 2 });
    return last.items[last.items.length - 1] ?? second;
  },
  /** İşçinin telefonundan canlı lokasiya istəyir (gözləyən sorğu varsa, mövcud sorğu qaytarılır) */
  requestLive: (userId: string) =>
    request<LiveLocationRequest | null>({ url: url.requestLive(userId), method: 'POST' }),
  liveRequest: (requestId: string) => http.get<LiveLocationRequest | null>(url.requestLive(requestId)),
};

export const missedApi = {
  list: (filter: MissedUpdateFilter, page: PageParams) => getPage<MissedUpdate>(url.missedUpdates, filter, page),
  async unseenCount(): Promise<number> {
    const data = await http.get<number | { count: number } | null>(url.missedUnseenCount);
    return typeof data === 'number' ? data : (data?.count ?? 0);
  },
  seen: (id: string) => send('PATCH', url.missedSeen(id)),
  seenAll: (trackingGroupId?: string) => send('PATCH', url.missedSeenAll, undefined, { trackingGroupId }),
};

const withStatus = (group: TrackingGroup): TrackingGroup => ({ ...group, status: toGroupStatus(group.status) });

/** İş saatı göndərilən əməliyyatlar: "Validation failed" əvəzinə əsl xəta mətni göstərilir */
const sendShift = async (method: Method, path: string, data: unknown): Promise<string> => {
  try {
    return await send(method, path, data);
  } catch (e) {
    throw withFirstError(e);
  }
};

/** 927 / 928-də serverin mesajı əvəzinə nə etməli olduğunu izah edən mesaj göstərilir */
const sendMembers = async (path: string, data: TrackingGroupCreate | TrackingGroupMembersAdd): Promise<string> => {
  try {
    return await sendShift('POST', path, data);
  } catch (e) {
    if (!isMemberNotAllowed(e)) throw e;
    throw new ApiError(
      e.code,
      'Seçilmiş işçilərdən biri artıq qrupa əlavə oluna bilməz: hesabı deaktiv edilib və ya rolu dəyişib. Seçimi yoxlayıb yenidən cəhd edin',
      { status: e.status, businessCode: e.businessCode },
    );
  }
};

export const groupsApi = {
  async list(filter: TrackingGroupFilter, page: PageParams): Promise<Paginated<TrackingGroup>> {
    const result = await getPage<TrackingGroup>(url.trackingGroups, filter, page);
    return { ...result, items: result.items.map(withStatus) };
  },
  all: async (filter: TrackingGroupFilter = {}) => (await groupsApi.list(filter, ALL)).items,
  activeCount: async () => (await groupsApi.list({ Status: 'Activated' }, { Page: 1, PageSize: 1 })).meta.totalItems,
  detail: async (id: string) => withStatus(await http.get<TrackingGroup>(url.trackingGroup(id))),
  create: (data: TrackingGroupCreate) => sendMembers(url.trackingGroups, data),
  update: (id: string, data: TrackingGroupUpdate) => send('PUT', url.trackingGroup(id), data),
  remove: (id: string) => send('DELETE', url.trackingGroup(id)),
  activate: (id: string, data: TrackingGroupActivate) => sendShift('PATCH', `${url.trackingGroup(id)}/activate`, data),
  /** null: iş saatı silinir. Başlamış qrupda dəyişiklik sabahdan qüvvəyə minir (tarix cavab mesajındadır) */
  setShift: (id: string, shift: ShiftBody | null) =>
    sendShift('PUT', `${url.trackingGroup(id)}/update-shift`, { shift }),
  /** Aktiv qrupun müddəti (başlamış qrupda yalnız bitmə tarixi) */
  changePeriod: (id: string, data: TrackingGroupPeriodUpdate) => send('PATCH', `${url.trackingGroup(id)}/period`, data),
  /** Geri qaytarılmır: bitmiş qrup yenidən aktivləşdirilə bilməz */
  finish: (id: string) => send('PATCH', `${url.trackingGroup(id)}/finish`),
  addMembers: (id: string, data: TrackingGroupMembersAdd) => sendMembers(`${url.trackingGroup(id)}/members`, data),
  removeMember: (id: string, userId: string) =>
    send('DELETE', `${url.trackingGroup(id)}/members/${encodeURIComponent(userId)}`),
  /** userId verilməzsə bütün qrupun intervalı dəyişir */
  setInterval: (id: string, intervalMinutes: number, userId?: string) =>
    send('PUT', `${url.trackingGroup(id)}${userId ? `/members/${encodeURIComponent(userId)}` : ''}/update-interval`, {
      intervalMinutes,
    }),
};

/** Sual şablonları: təyinat ayrı suala yox, şablona edilir */
export const batchesApi = {
  list: (search: string | undefined, page: PageParams) =>
    getPage<QuestionBatch>(url.questionBatches, { Search: search }, page),
  all: async () => (await batchesApi.list(undefined, ALL)).items,
  detail: (id: string) => http.get<QuestionBatchDetail>(url.questionBatch(id)),
  create: (data: QuestionBatchCreate) => send('POST', url.questionBatches, data),
  /** Yalnız ad dəyişir: kilidli şablonda da olar */
  rename: (id: string, name: string) => send('PUT', url.questionBatch(id), { name }),
  remove: (id: string) => send('DELETE', url.questionBatch(id)),
  addQuestion: (id: string, text: string) => send('POST', `${url.questionBatch(id)}/questions`, { text }),
  updateQuestion: (id: string, questionId: string, text: string) =>
    send('PUT', `${url.questionBatch(id)}/questions/${encodeURIComponent(questionId)}`, { text }),
  /** Şablonun son sualı silinə bilməz */
  removeQuestion: (id: string, questionId: string) =>
    send('DELETE', `${url.questionBatch(id)}/questions/${encodeURIComponent(questionId)}`),
  assign: (id: string, { trackingGroupId, userIds, frequency }: QuestionAssign) =>
    userIds
      ? send('POST', `${url.questionBatch(id)}/assign-users`, { trackingGroupId, userIds, frequency })
      : send('POST', `${url.questionBatch(id)}/assign-group`, { trackingGroupId, frequency }),
  assignments: (filter: QuestionAssignmentFilter, page: PageParams) =>
    getPage<QuestionAssignment>(url.questionBatchAssignments, filter, page),
  removeAssignment: (id: string) => send('DELETE', url.questionBatchAssignment(id)),
};

export const questionsApi = {
  // SİLİNMƏLİ (portalda artıq yoxdur): list, all, create, update, remove
  list: (search: string | undefined, page: PageParams) => getPage<Question>(url.questions, { Search: search }, page),
  all: async () => (await questionsApi.list(undefined, ALL)).items,
  create: (text: string) => send('POST', url.questions, { text }),
  update: (id: string, text: string) => send('PUT', url.question(id), { text }),
  remove: (id: string) => send('DELETE', url.question(id)),
  // Buradan aşağısı qalır
  frequencies: () => getList<MetaDataOption>(url.questionFrequencies),
  /** İşçinin sual günləri, backend-in sırası ilə (ən yeni gün birinci); səhifələnmir */
  async days(groupId: string, userId: string): Promise<QuestionDay[]> {
    const data = await http.get<QuestionGroupStatus | null>(url.questionGroupStatus(groupId), { params: { userId } });
    return data?.users?.find((u) => u.userId === userId)?.questions ?? [];
  },
};
