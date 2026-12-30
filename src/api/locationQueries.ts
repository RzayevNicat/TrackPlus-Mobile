import { useQuery } from '@tanstack/react-query';

import { locationService } from './locations';

export const locationKeys = {
  config: ['tracking', 'config'] as const,
};

/** GET /api/Locations/my-config: izləmə parametrləri. Hər dəfə açılanda və 5 dəqiqədən bir yenilənir */
export const useTrackingConfigQuery = (enabled: boolean) =>
  useQuery({
    queryKey: locationKeys.config,
    queryFn: () => locationService.getMyConfig(),
    enabled,
    refetchOnMount: 'always',
    refetchInterval: 5 * 60_000,
    // Konfiqurasiya həmişə təzə olmalıdır (server vaxtı ilə sinxron)
    staleTime: 0,
    gcTime: 0,
    // Arxa plandakı sorğudur, istifadəçi başlatmır
    meta: { silentError: true },
  });
