// Tətbiqin rəng palitrası. Rəngləri yalnız buradan dəyişin.
export const palette = {
  primary: '#0D9488',
  primaryDark: '#0F766E',
  accent: '#14B8A6',
  accentLight: '#5EEAD4',
  onPrimary: '#FFFFFF',
  light: {
    background: '#F7FAFA',
    surface: '#FFFFFF',
    surfaceMuted: '#F1F5F5',
    border: '#E2E8EA',
    text: '#0F172A',
    textMuted: '#64748B',
    title: '#0F766E',
    brandSoft: '#CCFBF1',
  },
  dark: {
    background: '#0B1215',
    surface: '#111A1E',
    surfaceElevated: '#172328',
    border: '#22323A',
    text: '#E2ECEE',
    textMuted: '#8FA3A9',
    title: '#2DD4BF',
    brandSoft: '#123B37',
  },
  /** Modal, sheet və açılan siyahılar: arxadakı ekrandan seçilən firuzəyi çalar */
  modal: {
    light: {
      background: '#E0F2EF',
      surface: '#FFFFFF',
      surfaceMuted: '#F3FAF9',
      field: '#FFFFFF',
      border: '#9FCFC8',
      text: '#0F172A',
      textMuted: '#4B5F6B',
      title: '#0F766E',
      brandSoft: '#BFE9E2',
      primary: '#0F766E',
      onPrimary: '#FFFFFF',
      link: '#0F766E',
      status: { success: '#15803D', error: '#B91C1C', warning: '#C2410C', info: '#1D4ED8', neutral: '#52616F' },
    },
    dark: {
      background: '#1B2F34',
      surface: '#233E43',
      surfaceMuted: '#1F373C',
      field: '#13242A',
      border: '#3D6466',
      text: '#E8F3F3',
      textMuted: '#A9BFC3',
      title: '#5EEAD4',
      brandSoft: '#1A544E',
      primary: '#14B8A6',
      onPrimary: '#042F2E',
      link: '#5EEAD4',
      status: { success: '#4ADE80', error: '#FCA5A5', warning: '#FDBA74', info: '#93C5FD', neutral: '#A9BFC3' },
    },
  },
  status: {
    success: '#16A34A',
    error: '#DC2626',
    warning: '#EA580C',
    info: '#2563EB',
    neutral: '#64748B',
  },
} as const;

export type ThemeMode = 'light' | 'dark';

interface ButtonColors {
  bg: string;
  fg: string;
  border: string;
}

export interface Theme {
  mode: ThemeMode;
  isDark: boolean;
  primary: string;
  primaryDark: string;
  accent: string;
  accentLight: string;
  onPrimary: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textMuted: string;
  title: string;
  brandSoft: string;
  status: { success: string; error: string; warning: string; info: string; neutral: string };
  // Komponentlər üçün qısa adlar
  surfaceAlt: string;
  placeholder: string;
  link: string;
  danger: string;
  success: string;
  warning: string;
  info: string;
  shadow: string;
  button: Record<'primary' | 'secondary' | 'danger', ButtonColors>;
}

function buildTheme(mode: ThemeMode): Theme {
  const isDark = mode === 'dark';
  const base = {
    background: palette[mode].background,
    surface: palette[mode].surface,
    border: palette[mode].border,
    text: palette[mode].text,
    textMuted: palette[mode].textMuted,
    title: palette[mode].title,
    brandSoft: palette[mode].brandSoft,
  };
  // Light-da surfaceElevated, dark-da surfaceMuted yoxdur: ən yaxın rənglə tamamlanır.
  const surfaceMuted = isDark ? palette.dark.surfaceElevated : palette.light.surfaceMuted;
  const surfaceElevated = isDark ? palette.dark.surfaceElevated : palette.light.surface;

  return {
    mode,
    isDark,
    primary: palette.primary,
    primaryDark: palette.primaryDark,
    accent: palette.accent,
    accentLight: palette.accentLight,
    onPrimary: palette.onPrimary,
    ...base,
    surfaceMuted,
    surfaceElevated,
    status: palette.status,
    surfaceAlt: surfaceMuted,
    placeholder: base.textMuted,
    link: isDark ? palette.accent : palette.primaryDark,
    danger: palette.status.error,
    success: palette.status.success,
    warning: palette.status.warning,
    info: palette.status.info,
    shadow: '#000000',
    button: {
      primary: { bg: palette.primary, fg: palette.onPrimary, border: 'transparent' },
      secondary: { bg: surfaceMuted, fg: base.text, border: base.border },
      danger: { bg: 'transparent', fg: palette.status.error, border: palette.status.error },
    },
  };
}

/** Modalın içindəki komponentlər (sahə, düymə, kart) eyni adlarla bu rəngləri alır */
function buildModalTheme(base: Theme): Theme {
  const { field, ...modal } = palette.modal[base.mode];
  return {
    ...base,
    ...modal,
    surfaceElevated: modal.surface,
    surfaceAlt: field,
    placeholder: modal.textMuted,
    danger: modal.status.error,
    success: modal.status.success,
    warning: modal.status.warning,
    info: modal.status.info,
    button: {
      primary: { bg: modal.primary, fg: modal.onPrimary, border: 'transparent' },
      secondary: { bg: modal.surface, fg: modal.link, border: modal.primary },
      danger: { bg: palette.status.error, fg: palette.onPrimary, border: 'transparent' },
    },
  };
}

export const lightTheme = buildTheme('light');
export const darkTheme = buildTheme('dark');
export const lightModalTheme = buildModalTheme(lightTheme);
export const darkModalTheme = buildModalTheme(darkTheme);

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
