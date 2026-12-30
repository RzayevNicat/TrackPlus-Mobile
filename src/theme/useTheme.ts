import { createContext, use, useMemo } from 'react';

import { darkModalTheme, darkTheme, lightModalTheme, lightTheme, type Theme } from './colors';
import { useThemeMode } from './themeMode';

/** Modalın məzmununu əhatə edir: içəridə useTheme modal rənglərini qaytarır */
export const ModalThemeContext = createContext(false);

/** Modal səthinin rəngləri (modalın özünü çəkən komponentlər üçün) */
export function useModalTheme(): Theme {
  return useThemeMode() === 'dark' ? darkModalTheme : lightModalTheme;
}

/** Ayarlarda seçilmiş temanı qaytarır; modalın içində onun modal variantını. */
export function useTheme(): Theme {
  const isDark = useThemeMode() === 'dark';
  const inModal = use(ModalThemeContext);
  if (inModal) return isDark ? darkModalTheme : lightModalTheme;
  return isDark ? darkTheme : lightTheme;
}

/** Temaya bağlı StyleSheet yaradır: const styles = useThemedStyles(makeStyles); */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
