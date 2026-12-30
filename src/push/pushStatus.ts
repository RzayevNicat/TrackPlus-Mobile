/**
 * Push-un vəziyyəti (yalnız dev/preview build-də Profildə göstərilir).
 * Token-in özü burada saxlanılmır və göstərilmir, yalnız nəticə.
 */
import Constants from 'expo-constants';
import { useSyncExternalStore } from 'react';

export interface PushStatus {
  firebase: string;
  permission: string;
  token: string;
  server: string;
  lastPush: string;
}

export const SHOW_PUSH_STATUS = Constants.expoConfig?.extra?.showPushStatus === true;

let current: PushStatus = {
  firebase: 'Yoxlanılmayıb',
  permission: 'Yoxlanılmayıb',
  token: 'Yoxlanılmayıb',
  server: 'Göndərilməyib',
  lastPush: 'Hələ yoxdur',
};
const listeners = new Set<() => void>();

export const setPushStatus = (patch: Partial<PushStatus>) => {
  current = { ...current, ...patch };
  listeners.forEach((l) => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const usePushStatus = () => useSyncExternalStore(subscribe, () => current);
