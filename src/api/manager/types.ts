/** Moderator / direktor tərəfinin DTO-ları (TrackPlus portalındakı src/types ilə eynidir) */
import type { LocationStatusValue } from '@/api/locations';
import type { GroupStatus } from '@/utils/groupStatus';
import type { PendingShiftDTO, ShiftDTO } from '@/utils/shift';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

/** Səhifələnmiş siyahı: backend `{ items, meta }` qaytarır */
export interface Paginated<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface PageParams {
  Page: number;
  PageSize: number;
}

/** MetaDatas cavablarının elementi */
export interface MetaDataOption {
  value: number;
  label: string;
}

/* --------------------------------- Hesab, şirkət --------------------------------- */

export interface CorporateMe {
  firstName: string;
  lastName: string;
  fatherName: string;
  email: string;
  phoneNumber: string;
  identityCardSeriesNumber: string;
  personalIdentificationFinCode: string;
  isDirector: boolean;
}

export type CorporateMeUpdate = Omit<CorporateMe, 'isDirector'>;

export const BuildingType = { Other: 0, BusinessCenter: 1, Object: 2, Apartment: 3, House: 4 } as const;
export type BuildingTypeValue = (typeof BuildingType)[keyof typeof BuildingType];

export type AddressExtraField = 'apartmentName' | 'entrance' | 'floor' | 'flatNumber' | 'houseNumber';

/** Bina növünə görə tələb olunan əlavə ünvan sahələri */
export const BUILDING_TYPE_FIELDS: Record<BuildingTypeValue, AddressExtraField[]> = {
  [BuildingType.Other]: [],
  [BuildingType.BusinessCenter]: ['apartmentName', 'entrance', 'floor'],
  [BuildingType.Object]: [],
  [BuildingType.Apartment]: ['apartmentName', 'entrance', 'floor', 'flatNumber'],
  [BuildingType.House]: ['houseNumber'],
};

export interface ActualAddress {
  buildingType: BuildingTypeValue;
  addressInformation: string | null;
  latitude: number;
  longitude: number;
  apartmentName: string | null;
  floor: number | null;
  entrance: string | null;
  flatNumber: number | null;
  houseNumber: string | null;
}

export interface CompanyDetail {
  companyName: string;
  voen: string;
  legalAddress: string;
  phoneNumber: string;
  registrationDate: string;
  businessActivity: { id: string; activityName: string } | null;
  actualAddress: ActualAddress | null;
}

export interface CompanyDetailUpdate {
  companyName: string;
  voen: string;
  legalAddress: string;
  businessActivityId: string;
  actualAddress: ActualAddress;
}

export interface BusinessActivity {
  id: string;
  activityName: string;
}

/* ------------------------------------ İşçilər ------------------------------------ */

export interface CompanyUser {
  id: string;
  firstName: string;
  lastName: string;
  fatherName: string;
  email: string;
  isDirector: boolean;
  isModerator: boolean;
  isActive: boolean;
  personalIdentificationFinCode: string;
  phoneNumber: string;
  /** Rolun adı, məs. "İstifadəçi" / "Moderator" */
  role: string;
}

export const Role = { User: 0, Moderator: 1 } as const;

/** CompanyEmployeeSignUpDTO */
export interface CompanyUserCreate {
  firstName: string;
  lastName: string;
  fatherName: string;
  email: string;
  password: string;
  phoneNumber: string;
  identityCardSeriesNumber: string;
  personalIdentificationFinCode: string;
  /** Rol dəyəri (MetaDatas/roles) */
  role: number;
}

/* ----------------------------------- Lokasiyalar ---------------------------------- */

/** İşçinin son lokasiyası */
export interface CurrentLocation {
  userId: string;
  fullName: string;
  phoneNumber: string;
  /** Aktiv qrupda deyilsə null */
  intervalMinutes: number | null;
  latitude: number | null;
  longitude: number | null;
  recordedAt: string | null;
  receivedAt: string | null;
  lastSeenAt: string | null;
  nextExpectedAt: string | null;
  /** Qrupun cari dövründə son tarixçə qeydinin statusu; yeni əlavə olunmuş üzvdə null */
  status: { value: LocationStatusValue; label: string } | null;
  /** İşçinin iş saatı var; false olanda isInShift əhəmiyyətsizdir */
  hasShift?: boolean;
  isInShift?: boolean;
  nextShiftStartsAt?: string | null;
}

/** Canlı lokasiya sorğusunun statusu (request-live) */
export const LiveRequestStatus = {
  Waiting: 0,
  Received: 1,
  Timeout: 2,
  GpsClosed: 3,
  PushNotDelivered: 4,
} as const;
export type LiveRequestStatusValue = (typeof LiveRequestStatus)[keyof typeof LiveRequestStatus];

export interface LiveLocationRequest {
  id: string;
  status: { value: LiveRequestStatusValue; label: string };
  /** isLastKnown false və status 1 (alındı): canlı nöqtə; isLastKnown true: işçinin ən son göründüyü yer */
  latitude: number | null;
  longitude: number | null;
  /** true: canlı lokasiya alınmayıb (GPS bağlıdır, cavab gəlmədi, sorğu çatmadı və s.) */
  isLastKnown: boolean;
  /** Son məlum lokasiyanın göndərildiyi vaxt */
  lastKnownAt: string | null;
  /** Gözləyən sorğu varsa, təkrar basanda mövcud sorğu qaytarılır */
  isExisting?: boolean;
}

/** Lokasiya tarixçəsinin bir qeydi */
export interface LocationRecord {
  id: string;
  userId: string;
  fullName: string;
  status: { value: LocationStatusValue; label: string } | null;
  latitude: number | null;
  longitude: number | null;
  receivedAt: string | null;
  expectedAt: string | null;
}

export interface LocationHistoryFilter {
  UserId: string;
  TrackingGroupId?: string;
  /** Backend yerli (Bakı) vaxtla müqayisə edir: saat qurşağısız "YYYY-MM-DDTHH:mm:ss" */
  From?: string;
  To?: string;
  Status?: LocationStatusValue;
}

/** Marşrut xəttinin nöqtəsi: cavab səhifələnmir */
export interface TrackPoint {
  latitude: number;
  longitude: number;
  receivedAt: string;
}

/** Aralıq verilməyəndə qrupun bütün dövrü qayıdır */
export interface LocationTrackFilter {
  userId: string;
  trackingGroupId?: string;
  /** Yerli (Bakı) vaxt, saat qurşağısız "YYYY-MM-DDTHH:mm:ss" */
  from?: string;
  to?: string;
}

/* ----------------------------- Buraxılmış lokasiyalar ----------------------------- */

export interface MissedUpdate {
  id: string;
  userId: string;
  fullName: string;
  phoneNumber: string | null;
  trackingGroupId: string;
  trackingGroupName: string;
  /** Lokasiyanın gəlməli olduğu, amma gəlmədiyi vaxt (yeganə vaxt sahəsi) */
  expectedAt: string;
  /** Bu siyahıda həmişə { value: 2, label: "Buraxıldı (lokasiya gəlmədi)" } */
  status: { value: LocationStatusValue; label: string } | null;
  isSeen: boolean;
  seenAt: string | null;
}

export interface MissedUpdateFilter {
  TrackingGroupId?: string;
  IsSeen?: boolean;
  From?: string;
  To?: string;
}

/* ------------------------------------ Qruplar ------------------------------------ */

/** İş saatı ("HH:mm"), hər gün eynidir; end < start: gecə növbəsi */
export interface ShiftBody {
  start: string;
  end: string;
}

export interface TrackingGroupMember {
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  isActive: boolean;
  locationUpdateIntervalMinutes: number | null;
  addedAt: string;
  shift?: ShiftDTO | null;
  pendingShift?: PendingShiftDTO | null;
}

export interface TrackingGroup {
  id: string;
  name: string;
  description: string | null;
  intervalMinutes?: number | null;
  /** Server cavabından toGroupStatus ilə çevrilir */
  status?: GroupStatus;
  /** Aktivləşdirmək / bitirmək olar (server hesablayır) */
  canActivate?: boolean;
  canFinish?: boolean;
  activeFrom: string | null;
  activeTo: string | null;
  memberCount: number;
  /** Bütün üzvlər üçün eyni iş saatı; fərqlidirsə null və shiftMixed true */
  shift?: ShiftDTO | null;
  shiftMixed?: boolean;
  /** Ən azı bir üzvün iş saatı var */
  hasShift?: boolean;
  /** Üzvlərin gözləyən dəyişikliyi fərqlidirsə null və hasPendingShift true */
  pendingShift?: PendingShiftDTO | null;
  hasPendingShift?: boolean;
  /** Yalnız detal cavabında */
  members?: TrackingGroupMember[];
}

/** İşçinin ezamiyyət qrupu: marşrutda "Ezamiyyət ərzində" üçün */
export type TripGroup = Pick<TrackingGroup, 'id' | 'name' | 'activeFrom' | 'activeTo'>;

export interface TrackingGroupFilter {
  Status?: GroupStatus;
  Search?: string;
}

export interface TrackingGroupUpdate {
  name: string;
  description: string | null;
}

export interface TrackingGroupCreate extends TrackingGroupUpdate {
  memberIds: string[];
  intervalMinutes: number | null;
  /** Seçilməyibsə göndərilmir */
  shift?: ShiftBody;
}

/** Tarixlər Bakı vaxtı ilə, saat qurşağısız: "YYYY-MM-DDTHH:mm:ss" */
export interface TrackingGroupActivate {
  activeFrom: string;
  activeTo: string;
  /** null: qrupun mövcud intervalı */
  intervalMinutes: number | null;
  /** Göndərilməsə əvvəlki iş saatı qalır, göndərilsə bütün üzvlərinkini əvəz edir */
  shift?: ShiftBody;
}

/** Başlamış qrupda activeFrom göndərilmir (null) */
export interface TrackingGroupPeriodUpdate {
  activeFrom: string | null;
  activeTo: string;
}

export interface TrackingGroupMembersAdd {
  userIds: string[];
  /** null: qrupun intervalı */
  intervalMinutes: number | null;
  /** Göndərilməsə və bütün üzvlərinki eynidirsə qrupun iş saatı tətbiq olunur */
  shift?: ShiftBody;
}

/* ------------------------------------ Suallar ------------------------------------ */

/** Sual şablonu: ad və bir və ya bir neçə sual */
export interface QuestionBatch {
  id: string;
  name: string;
  questionCount: number;
  groupCount: number;
  /** Aktiv qrupa təyin olunubsa true: suallar dəyişmir, şablon silinmir; adı dəyişmək olar */
  isLocked: boolean;
  createdAt: string;
}

export interface BatchQuestion {
  id: string;
  text: string;
}

export interface QuestionBatchDetail extends QuestionBatch {
  questions: BatchQuestion[];
}

/** Ən azı bir sual */
export interface QuestionBatchCreate {
  name: string;
  questions: string[];
}

/** SİLİNMƏLİ (portalda artıq yoxdur) */
export interface Question {
  id: string;
  text: string;
  createdAt: string;
}

export interface QuestionAssign {
  trackingGroupId: string;
  /** null: qrupun bütün üzvlərinə */
  userIds: string[] | null;
  /** QuestionFrequency dəyəri */
  frequency: number;
}

export interface QuestionAssignment {
  id: string;
  questionBatchId: string;
  questionBatchName: string;
  trackingGroupId: string;
  trackingGroupName: string;
  userId: string | null;
  /** null: bütün qrup */
  fullName: string | null;
  /** Tezlik adı ilə birlikdə gəlir */
  frequency?: MetaDataOption | null;
  createdAt: string | null;
  /** Bəzi cavablarda təyin tarixi bu adla gəlir */
  assignedAt?: string | null;
}

export interface QuestionAssignmentFilter {
  QuestionBatchId?: string;
  TrackingGroupId?: string;
  UserId?: string;
}

/** Sual gününün vəziyyəti; ad backend-in label-idir */
export const QuestionDayState = {
  Pending: 0,
  Answered: 1,
  Missed: 2,
  Late: 3,
} as const;

/** Bir günün sualı: cavablanan, gec cavablanan, buraxılan və gözləyən günlər */
export interface QuestionDay {
  occurrenceId: string;
  questionId: string;
  questionBatchName: string;
  questionText: string;
  /** Cavab gözlənildiyi gün */
  dueDate: string;
  state: { value: number; label: string };
  /** Cavablanmayan gündə null */
  answerText: string | null;
  answeredAt: string | null;
  /** Gec cavab: gün bitəndən neçə gün sonra verilib */
  daysLate: number | null;
}

/** GET Questions/groups/{groupId}/status */
export interface QuestionGroupStatus {
  users: { userId: string; questions: QuestionDay[] }[];
}
