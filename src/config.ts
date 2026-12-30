/**
 * API konfiqurasiyası.
 * Layihənin kökündə `.env` faylı yaradın:  EXPO_PUBLIC_API_URL=http://192.168.x.x:PORT
 * (yalnız host və port; `/api/Account/...` hissəsini endpoint-lər özü əlavə edir)
 *
 * Qeyd: telefonda `localhost` telefonun özü deməkdir, kompüter yox! Kompüterin LAN IP-sini yazın.
 */
const baseURL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');

if (__DEV__ && !baseURL) console.warn('[api] EXPO_PUBLIC_API_URL təyin olunmayıb (.env faylına baxın)');

export const API_CONFIG = {
  baseURL,
  timeoutMs: 20_000,
  endpoints: {
    signIn: '/api/Account/corporate/sign-in',
    refresh: '/api/Account/refresh-token',
    forgotPassword: '/api/Account/corporate/forgot-password',
    verifyForgotPassword: '/api/Account/corporate/verify-forgot-password',
    resetPassword: '/api/Account/corporate/reset-password',
    logout: '/api/Account/logout',
    changePassword: '/api/Account/change-password',
    myGroups: '/api/MyGroups',
    myGroup: (groupId: string) => `/api/MyGroups/${encodeURIComponent(groupId)}`,
    myGroupQuestions: (groupId: string) => `/api/Questions/my/groups/${encodeURIComponent(groupId)}`,
    myAnswer: '/api/Questions/my/answers',
    locationsMyConfig: '/api/Locations/my-config',
    locations: '/api/Locations',
    // Cihazın FCM token-i
    deviceToken: '/api/Account/device-token',
    simaUserQr: () => `/api/Sima/user/qr`,
    verifyUser: () => `/api/Account/corporate/verify-me`,
  },
  /** Moderator / direktor tərəfi (TrackPlus portalı ilə eyni endpoint-lər) */
  manager: {
    me: '/api/Account/corporate/me',
    myCompany: '/api/Account/corporate/my-company',
    companyUsers: '/api/Account/corporate/my-company-users',
    addCompanyUser: '/api/Account/corporate/add-company-user',
    userActiveStatus: (id: string) => `/api/Account/corporate/users/${encodeURIComponent(id)}/active-status`,
    businessActivities: '/api/BusinessActivities',
    buildingTypes: '/api/MetaDatas/building-types',
    roles: '/api/MetaDatas/roles',
    questionFrequencies: '/api/MetaDatas/question-frequencies',
    currentLocations: '/api/Locations/current',
    currentLocation: (userId: string) => `/api/Locations/current/${encodeURIComponent(userId)}`,
    locationHistory: '/api/Locations/history',
    locationTrack: '/api/Locations/track',
    /** POST: id işçinindir; GET: id sorğunundur */
    requestLive: (id: string) => `/api/Locations/request-live/${encodeURIComponent(id)}`,
    missedUpdates: '/api/MissedLocationUpdates',
    missedUnseenCount: '/api/MissedLocationUpdates/unseen-count',
    missedSeenAll: '/api/MissedLocationUpdates/seen-all',
    missedSeen: (id: string) => `/api/MissedLocationUpdates/${encodeURIComponent(id)}/seen`,
    trackingGroups: '/api/TrackingGroups',
    trackingGroup: (id: string) => `/api/TrackingGroups/${encodeURIComponent(id)}`,
    questionBatches: '/api/QuestionBatches',
    questionBatch: (id: string) => `/api/QuestionBatches/${encodeURIComponent(id)}`,
    questionBatchAssignments: '/api/QuestionBatches/assignments',
    questionBatchAssignment: (id: string) => `/api/QuestionBatches/assignments/${encodeURIComponent(id)}`,
    // SİLİNMƏLİ (portalda artıq yoxdur): questions, question
    questions: '/api/Questions',
    question: (id: string) => `/api/Questions/${encodeURIComponent(id)}`,
    questionGroupStatus: (groupId: string) => `/api/Questions/groups/${encodeURIComponent(groupId)}/status`,
  },
} as const;

/** Authorization başlığı tələb etməyən endpoint-lər */
export const PUBLIC_ENDPOINTS: string[] = [
  API_CONFIG.endpoints.signIn,
  API_CONFIG.endpoints.refresh,
  API_CONFIG.endpoints.forgotPassword,
  API_CONFIG.endpoints.verifyForgotPassword,
  API_CONFIG.endpoints.resetPassword,
];
