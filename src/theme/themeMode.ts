import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

import type { ThemeMode } from './colors';

const KEY = 'gps.themePreference';

/** İlk açılışda və saxlanmış dəyər tanınmayanda (məs. köhnə "system") işləyən tema */
const DEFAULT_MODE: ThemeMode = 'light';

/** Sinxron oxunur ki, ilk kadr artıq seçilmiş tema ilə çəkilsin. SecureStore yoxdursa (web) standart tema işləyir. */
const read = (): ThemeMode => {
  try {
    const saved = SecureStore.getItem(KEY);
    return saved === 'light' || saved === 'dark' ? saved : DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
  }
};

/** Native hissələr də (Alert, klaviatura) telefonun ayarı ilə yox, seçilmiş tema ilə görünsün */
const applyNative = (value: ThemeMode) => {
  // react-native-web-də setColorScheme yoxdur
  if (typeof Appearance.setColorScheme === 'function') Appearance.setColorScheme(value);
};

let mode = read();
applyNative(mode);

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Temanı dərhal dəyişir və yadda saxlayır (çıxış edəndə də silinmir) */
export function setThemeMode(value: ThemeMode): void {
  if (value === mode) return;
  mode = value;
  applyNative(value);
  listeners.forEach((l) => l());
  void SecureStore.setItemAsync(KEY, value).catch(() => {});
}

export const useThemeMode = (): ThemeMode =>
  useSyncExternalStore(
    subscribe,
    () => mode,
    () => DEFAULT_MODE,
  );
