import { useResolvedTheme } from '@/theme';

export type ShadcnTokens = {
  dark: boolean;
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  brand: string;
  brandSoft: string;
  brandForeground: string;
  destructive: string;
  destructiveSoft: string;
  destructiveForeground: string;
  warning: string;
  warningSoft: string;
  success: string;
  successSoft: string;
  border: string;
  input: string;
  ring: string;
  radius: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    full: number;
  };
};

/**
 * Token semantik gaya `ui.shadcn.com` (base-nova / zinc neutral) yang tersinkron
 * secara reaktif dari tema inti Arus (`useResolvedTheme`).
 */
export function useShadcnTokens(): ShadcnTokens {
  const { dark, palette } = useResolvedTheme();

  return {
    dark,
    background: palette.canvas,
    foreground: palette.textPrimary,
    card: palette.surfacePrimary,
    cardForeground: palette.textPrimary,
    popover: palette.surfaceElevated,
    popoverForeground: palette.textPrimary,
    primary: palette.accentPrimary,
    primaryForeground: palette.onAccent,
    secondary: palette.surfaceSecondary,
    secondaryForeground: palette.textPrimary,
    muted: palette.surfaceSecondary,
    mutedForeground: palette.textSecondary,
    accent: palette.surfacePressed,
    accentForeground: palette.textPrimary,
    brand: palette.info,
    brandSoft: palette.infoSoft,
    brandForeground: '#FFFFFF',
    destructive: palette.negative,
    destructiveSoft: palette.negativeSoft,
    destructiveForeground: '#FAFAFA',
    warning: palette.warning,
    warningSoft: palette.warningSoft,
    success: palette.positive,
    successSoft: palette.positiveSoft,
    border: palette.borderSubtle,
    input: palette.borderStrong,
    ring: palette.focusRing,
    radius: {
      xs: 6,
      sm: 8,
      md: 10,
      lg: 14,
      xl: 18,
      full: 999,
    },
  };
}
