/** Moderator icazələri (backend-dəki permission adları ilə eynidir) */
export const PERMISSIONS = {
  add_employee: 'Şirkətə işçi əlavə etmək',
  view_employee: 'Şirkət işçilərini görmək',
  manage_employee: 'İşçilərin statusunu və yeniləmə intervalını dəyişmək',
  manage_tracking_groups: 'İzləmə qruplarını idarə etmək',
  manage_questions: 'Sualları idarə etmək və təyin etmək',
  view_locations: 'İşçilərin lokasiyalarını görmək',
  view_missed_updates: 'Buraxılmış lokasiya yeniləmələrini görmək',
  request_live_location: 'İşçinin telefonundan canlı lokasiya istəmək',
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const isPermission = (value: string): value is Permission => value in PERMISSIONS;

/**
 * İstifadəçi növü permission-lara görə təyin olunur:
 * tokendə heç bir permission yoxdursa user, ən azı biri varsa moderator.
 */
export type UserKind = 'user' | 'moderator';

export const userKindOf = (permissions: readonly string[]): UserKind => (permissions.length > 0 ? 'moderator' : 'user');

/** Permission-ların yazıldığı claim (Portal.EPost-Front-da olduğu kimi) */
const PERMISSION_CLAIMS = ['permission', 'permissions'];

/**
 * Tokendəki permission-ları massiv kimi qaytarır.
 * .NET JWT: bir permission olanda sətir, bir neçə olanda massiv, heç olmayanda claim ümumiyyətlə yoxdur.
 */
export const permissionsFromClaims = (claims: Record<string, unknown> | null): string[] => {
  if (!claims) return [];
  for (const key of PERMISSION_CLAIMS) {
    const value = claims[key];
    if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string' && v.length > 0);
    if (typeof value === 'string' && value) return [value];
  }
  return [];
};
