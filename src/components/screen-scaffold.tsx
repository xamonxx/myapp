import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useContext, type PropsWithChildren, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { AppText } from './app-text';

/** Tinggi tombol aksi melayang, dipakai mencadangkan ruang di dasar layar. */
const FAB_HEIGHT = 56;

/**
 * Dulu scaffold ini memudarkan isinya 0.88→1 setiap kali layar mendapat fokus,
 * sebagai pengganti transisi navigasi yang saat itu dimatikan. Sekarang Stack
 * dan Tabs punya animasinya sendiri, jadi fade tambahan hanya menghasilkan
 * kedipan kedua di atas transisi asli.
 */
export function ScreenScaffold({ children }: PropsWithChildren) {
  return <View style={{ flex: 1, backgroundColor: colors.canvas, overflow: 'hidden' }}>{children}</View>;
}

/**
 * Tinggi tab bar dibaca dari context alih-alih `useBottomTabBarHeight()`, yang
 * melempar error di luar navigator tab — dan scaffold ini juga dipakai layar
 * modal. Semua padding dasar layar berasal dari sini supaya tombol melayang
 * tidak pernah menutupi konten.
 */
export function useScreenInsets() {
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const safeArea = useSafeAreaInsets();
  const metrics = useMetrics();

  // Tab bar tetap berada di atas scene, jadi konten tetap mencadangkan tingginya.
  const insideTabs = tabBarHeight > 0;
  const bottomSafe = insideTabs ? 0 : safeArea.bottom;
  const fabBottom = insideTabs ? tabBarHeight + spacing.md : bottomSafe + spacing.md;

  const contentStyle: ViewStyle = {
    paddingHorizontal: metrics.gutter,
    width: '100%',
    maxWidth: metrics.contentMaxWidth,
    alignSelf: 'center',
  };

  return {
    tabBarHeight,
    contentStyle,
    /** Ruang bawah untuk layar yang punya tombol melayang. */
    scrollPadding: insideTabs ? tabBarHeight + FAB_HEIGHT + spacing.xl : bottomSafe + FAB_HEIGHT + spacing.xl,
    /** Ruang bawah untuk layar tanpa tombol melayang. */
    plainScrollPadding: insideTabs ? tabBarHeight + spacing.xl : bottomSafe + spacing.xl,
    fabBottom,
  };
}

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
};

export function PageHeader({ eyebrow, title, subtitle, action }: PageHeaderProps) {
  const safeArea = useSafeAreaInsets();
  const metrics = useMetrics();
  const topPadding = safeArea.top + spacing.xs;

  return (
    <View style={{ zIndex: 10, paddingTop: topPadding, paddingBottom: spacing.md, paddingHorizontal: metrics.gutter, gap: spacing.xs, maxWidth: metrics.contentMaxWidth, width: '100%', alignSelf: 'center' }}>
      {eyebrow ? <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 1.15, color: colors.accentStrong }}>{eyebrow}</AppText> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <AppText variant="largeTitle" style={{ flex: 1, fontSize: metrics.titleFontSize, lineHeight: Math.round(metrics.titleFontSize * 1.16) }} numberOfLines={2}>{title}</AppText>
        {action}
      </View>
      {subtitle ? <AppText variant="subhead">{subtitle}</AppText> : null}
    </View>
  );
}
