import { createContext, use } from 'react';

import type { PermissionStatus, PermissionStep } from './permissions';

export interface PermissionContextValue {
  /** Hələ yoxlanmayıbsa null */
  status: PermissionStatus | null;
  /** Sistem pəncərəsi açıqdır */
  busy: boolean;
  /** Lokasiya icazəsi izahatla istənilsin deyə icazə ekranını açır */
  askLocation: () => void;
  request: (step: PermissionStep) => Promise<void>;
  /** İcazənin söndürüldüyü sistem ayarını açır: tətbiq icazəni özü geri götürə bilmir */
  openDisable: (step: PermissionStep) => Promise<void>;
}

/** PermissionGate doldurur; yalnız user tərəfində var */
export const PermissionContext = createContext<PermissionContextValue | null>(null);

export const usePermissions = () => use(PermissionContext);
