/**
 * Qruplar və suallar: GET /api/Questions/my/groups
 * Backend DTO-ları: MyGroupQuestionsGetDTO, MyGroupQuestionItemDTO.
 */
import { API_CONFIG } from '@/config';
import { toGroupStatus, type GroupStatus } from '@/utils/groupStatus';
import type { PendingShiftDTO, ShiftDTO } from '@/utils/shift';

import { request } from './client';

/** Backend-in enum cavabı (Phase, State, Frequency). Sahə adları dəqiq bilinmədiyi üçün çevik saxlanılır. */
export interface EnumItemDTO {
  id?: number | string;
  value?: number | string;
  key?: string;
  code?: string;
  name?: string;
  label?: string;
  text?: string;
  title?: string;
  description?: string;
}

/** Sualın vəziyyəti (backend QuestionState); ad backend-in label-idir */
export const QuestionState = {
  Pending: 0,
  Answered: 1,
  Missed: 2,
} as const;
export type QuestionStateValue = (typeof QuestionState)[keyof typeof QuestionState];

export interface QuestionStateDTO {
  value: QuestionStateValue;
  label: string;
}

export interface MyGroupQuestionItemDTO {
  /** Cavab göndərilərkən istifadə olunan id (hər gün üçün ayrı sətir) */
  occurrenceId: string;
  /** Sualın öz id-si (bütün günlər üçün eyni). Cavab bununla YOX, occurrenceId ilə göndərilir */
  questionId?: string;
  /** Sualın aid olduğu paketin adı; köhnə backend qaytarmır */
  questionBatchName?: string | null;
  questionText: string;
  /** Tezlik: enum obyekti və ya sadə mətn ola bilər */
  frequency?: EnumItemDTO | string | null;
  /** Gündəlik sual üçün həmin gün; ezamiyyət sualı üçün ezamiyyətin bitmə günü */
  dueDate: string;
  /** Rəng və məntiq value-ya, göstərilən ad label-ə görədir */
  state: QuestionStateDTO;
  /** Cavab düyməsi yalnız true olanda göstərilir (Missed + true = gec cavab) */
  canAnswer?: boolean;
  answerText?: string | null;
  answeredAt?: string | null;
  /** Gecikmiş cavab: vəziyyət Answered, amma vaxtından sonra cavablanıb */
  isLate?: boolean;
}

export interface QuestionBatch {
  /** null: paketi olmayan suallar */
  name: string | null;
  questions: MyGroupQuestionItemDTO[];
}

/** Sualları paket adına görə qruplaşdırır; paketlər və suallar backend-in sırasını saxlayır, paketsizlər əvvəldədir */
export const groupByBatch = (questions: MyGroupQuestionItemDTO[]): QuestionBatch[] => {
  const batches = new Map<string | null, MyGroupQuestionItemDTO[]>([[null, []]]);
  for (const q of questions) {
    const name = q.questionBatchName?.trim() || null;
    const list = batches.get(name);
    if (list) list.push(q);
    else batches.set(name, [q]);
  }
  return [...batches].filter(([, list]) => list.length > 0).map(([name, list]) => ({ name, questions: list }));
};

export interface MyGroupQuestionsGetDTO {
  groupId: string;
  groupName: string;
  description?: string | null;
  /** true: qrup hazırda aktivdir (cari ezamiyyət) */
  isCurrent: boolean;
  status?: GroupStatus;
  /** Current / Upcoming / Past */
  phase: EnumItemDTO;
  activeFrom?: string | null;
  activeTo?: string | null;
  answeredCount: number;
  missedCount: number;
  pendingCount: number;
  questions: MyGroupQuestionItemDTO[];
}

/**
 * Siyahıdakı qrup. Backend siyahı cavabı MyGroupQuestionsGetDTO (groupId, groupName, say sahələri) və ya
 * MyTrackingGroupGetDTO (id, name, interval, üzv sayı) şəklində ola bilər; ikisi də bu şəklə salınır.
 * Backend-in vermədiyi sahələr undefined qalır.
 */
export interface GroupListItem {
  groupId: string;
  groupName: string;
  description?: string | null;
  isCurrent: boolean;
  status?: GroupStatus;
  phase?: EnumItemDTO | null;
  activeFrom?: string | null;
  activeTo?: string | null;
  answeredCount?: number;
  missedCount?: number;
  pendingCount?: number;
  locationUpdateIntervalMinutes?: number;
  memberCount?: number;
  shift?: ShiftDTO | null;
  pendingShift?: PendingShiftDTO | null;
}

const asString = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : v == null ? undefined : String(v));
const asObject = <T>(v: unknown): T | null => (typeof v === 'object' && v !== null ? (v as T) : null);
const asNumber = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/** Siyahı elementini (hər iki DTO formasını) vahid GroupListItem-ə çevirir; id-si olmayan element atılır */
export const toGroupListItem = (raw: unknown): GroupListItem | null => {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const groupId = asString(o.groupId) ?? asString(o.id);
  if (!groupId) return null;
  const phase = o.phase && typeof o.phase === 'object' ? (o.phase as EnumItemDTO) : null;
  return {
    groupId,
    groupName: asString(o.groupName) ?? asString(o.name) ?? '—',
    description: asString(o.description) ?? null,
    isCurrent: o.isCurrent === true,
    status: toGroupStatus(o.status),
    phase,
    activeFrom: asString(o.activeFrom) ?? null,
    activeTo: asString(o.activeTo) ?? null,
    answeredCount: asNumber(o.answeredCount),
    missedCount: asNumber(o.missedCount),
    pendingCount: asNumber(o.pendingCount),
    locationUpdateIntervalMinutes: asNumber(o.locationUpdateIntervalMinutes),
    memberCount: asNumber(o.memberCount),
    shift: asObject<ShiftDTO>(o.shift),
    pendingShift: asObject<PendingShiftDTO>(o.pendingShift),
  };
};

export interface MyGroupsParams {
  isActive: boolean;
  page: number;
  pageSize: number;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  /** Backend ümumi say qaytarmırsa undefined */
  totalCount?: number;
  totalPages?: number;
  hasNext: boolean;
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/**
 * Səhifələnmiş cavabı vahid şəklə salır. Dəstəklənir: massiv, və ya
 * { items | data | results | list, totalCount | total | totalItems | count, totalPages, page, pageSize, hasNext... } obyekti.
 */
export const normalizePaged = <T>(raw: unknown, page: number, pageSize: number): PagedResult<T> => {
  if (Array.isArray(raw)) {
    return { items: raw as T[], page, pageSize, hasNext: raw.length >= pageSize };
  }
  const o = (raw ?? {}) as Record<string, unknown>;
  const list = [o.items, o.data, o.results, o.list, o.records].find(Array.isArray) as T[] | undefined;
  const items = list ?? [];
  const totalCount = num(o.totalCount) ?? num(o.total) ?? num(o.totalItems) ?? num(o.count);
  const totalPages = num(o.totalPages) ?? num(o.pageCount) ?? (totalCount !== undefined ? Math.ceil(totalCount / pageSize) : undefined);
  const currentPage = num(o.page) ?? num(o.pageNumber) ?? num(o.currentPage) ?? page;
  const flag = [o.hasNextPage, o.hasNext].find((v) => typeof v === 'boolean') as boolean | undefined;
  const hasNext = flag ?? (totalPages !== undefined ? currentPage < totalPages : items.length >= pageSize);
  return { items, page: currentPage, pageSize: num(o.pageSize) ?? pageSize, totalCount, totalPages, hasNext };
};

export const questionsService = {
  /** GET /api/Questions/my/groups?Page=&PageSize=&IsActive= */
  async getMyGroups({ isActive, page, pageSize }: MyGroupsParams): Promise<PagedResult<GroupListItem>> {
    const params = { Page: page, PageSize: pageSize, IsActive: isActive };
    const { data } = await request<unknown>({ url: API_CONFIG.endpoints.myGroups, method: 'GET', params });
    const paged = normalizePaged<unknown>(data, page, pageSize);
    return {
      ...paged,
      items: paged.items.map(toGroupListItem).filter((g): g is GroupListItem => g !== null),
    };
  },
};

/** GET /api/MyGroups/{groupId}: qrupun başlıq məlumatı */
export interface MyTrackingGroupGetDTO {
  id: string;
  name: string;
  description?: string | null;
  /** true: qrup hazırda aktivdir (cari ezamiyyət, lokasiya toplanır) */
  isCurrent: boolean;
  status?: GroupStatus;
  /** Current / Upcoming / Past */
  phase: EnumItemDTO;
  activeFrom?: string | null;
  activeTo?: string | null;
  /** İşçinin bu qrupda lokasiya göndərmə intervalı (dəqiqə) */
  locationUpdateIntervalMinutes: number;
  /** İşçinin qrupa əlavə olunma vaxtı */
  joinedAt: string;
  memberCount: number;
  /** İşçinin iş saatları; təyin olunmayıbsa null */
  shift?: ShiftDTO | null;
  /** Hələ qüvvəyə minməmiş yeni iş saatları */
  pendingShift?: PendingShiftDTO | null;
}

/** POST /api/Questions/my/answers gövdəsi */
export interface AnswerBody {
  occurrenceId: string;
  answerText: string;
}

export const groupService = {
  /** GET /api/MyGroups/{groupId} */
  async getGroup(groupId: string): Promise<MyTrackingGroupGetDTO> {
    const url = API_CONFIG.endpoints.myGroup(groupId);
    const { data } = await request<MyTrackingGroupGetDTO>({ url, method: 'GET' });
    return data && { ...data, status: toGroupStatus(data.status) };
  },

  /** GET /api/Questions/my/groups/{groupId}: qrupun bütün sualları (hər gün üçün ayrıca sətir) */
  async getGroupQuestions(groupId: string): Promise<MyGroupQuestionsGetDTO> {
    const url = API_CONFIG.endpoints.myGroupQuestions(groupId);
    const { data } = await request<MyGroupQuestionsGetDTO>({ url, method: 'GET' });
    // MÜVƏQQƏTİ: backend-in qaytardığı sual statuslarını yoxlamaq üçün (yalnız dev), sonra silinməlidir
    if (__DEV__) {
      const questions = Array.isArray(data?.questions) ? data.questions : [];
      console.log(`[suallar] ${data?.groupName}: ${questions.length} sual`);
      for (const { questionText, occurrenceId, state, canAnswer, isLate, dueDate } of questions) {
        console.log('[suallar]', JSON.stringify({ questionText, occurrenceId, state, canAnswer, isLate, dueDate }));
      }
    }
    return { ...data, status: toGroupStatus(data?.status), questions: Array.isArray(data?.questions) ? data.questions : [] };
  },

  /** POST /api/Questions/my/answers: server mesajını qaytarır */
  async answer(body: AnswerBody): Promise<string> {
    const url = API_CONFIG.endpoints.myAnswer;
    const { message } = await request({ url, method: 'POST', data: body });
    return message;
  },
};
