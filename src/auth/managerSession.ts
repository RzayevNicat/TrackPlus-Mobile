import { tokenStorage } from '@/api/tokenStorage';

import { decodeJwt } from './jwt';
import { permissionsFromClaims, userKindOf } from './permissions';

/** Saxlanmış tokendə permission varmı (moderator / direktor). React-dən kənarda, arxa fon tapşırığında da işləyir. */
export const isManagerSession = async (): Promise<boolean> => {
  const tokens = await tokenStorage.getTokens();
  return !!tokens && userKindOf(permissionsFromClaims(decodeJwt(tokens.accessToken))) === 'moderator';
};
