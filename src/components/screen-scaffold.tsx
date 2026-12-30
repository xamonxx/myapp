import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useContext, type PropsWithChildren, type ReactNode } from 'react';
import { Platform, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useResolvedTheme } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { AmbientBackdrop } from './ambient-backdrop';
import { AppText } from './app-text';
import { ProgressiveEdgeBlur } from './progressive-edge-blur';

/** Tinggi tombol aksi melayang compact untuk mencadangkan ruang gulir. */
const FAB_HEIGHT = 48;

export function ScreenScaffold({
  children,
  ambient = true,
  edgeBlur = true,
  topBlur = true,
  bottomBlur,
}: PropsWithChildren<{ ambient?: boolean; edgeBlur?: boolean; topBlur?: boolean; bottomBlur?: boolean }>) {
  const { palette } = useResolvedTheme();
  const safeArea = useSafeAreaInsets();
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  // Blur tepi bawah hanya aktif otomatis di layar tab (di bawah floating dock) agar
  // tidak pernah menutupi tombol footer/CTA pada form, modal, atau layar onboarding.
  const showBottomBlur = bottomBlur ?? tabBarHeight > 0;
  const topBlurHeight = safeArea.top + 42;
  const containerClip = (Platform.OS === 'web' ? 'clip' : 'hidden') as ViewStyle['overflow'];

  return (
    <View style={{ flex: 1, backgroundColor: palette.canvas, overflow: containerClip }}>
      {ambient ? <AmbientBackdrop /> : null}
      {children}
      {edgeBlur ? (
        <>
          {topBlur ? <ProgressiveEdgeBlur position="top" height={topBlurHeight} maxBlur={3} zIndex={14} /> : null}
          {showBottomBlur ? <ProgressiveEdgeBlur position="bottom" height={96} maxBlur={4} zIndex={8} /> : null}
        </>
      ) : null}
    </View>
  );
}

export function useScreenInsets() {
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const safeArea = useSafeAreaInsets();
  const metrics = useMetrics();

  const insideTabs = tabBarHeight > 0;
  const bottomSafe = insideTabs ? 0 : safeArea.bottom;
  const fabBottom = insideTabs ? tabBarHeight + spacing.md : bottomSafe + spacing.md;

  const contentStyle: ViewStyle = {
    paddingHorizontal: metrics.gutter,
    width: '100%',
    maxWidth: metrics.contentMaxWidth,
    alignSelf: 'center',
  };

  const formContentStyle: ViewStyle = {
    paddingHorizontal: metrics.gutter,
    width: '100%',
    maxWidth: metrics.formMaxWidth,
    alignSelf: 'center',
  };

  return {
    tabBarHeight,
    contentStyle,
    formContentStyle,
    scrollPadding: insideTabs ? tabBarHeight + FAB_HEIGHT + spacing.lg : bottomSafe + FAB_HEIGHT + spacing.lg,
    plainScrollPadding: insideTabs ? tabBarHeight + spacing.lg : bottomSafe + spacing.lg,
    fabBottom,
  };
}

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  embedded?: boolean;
};

/**
 * Header layar compact: memangkas bulk vertikal ~35% sambil menjaga wayfinding
 * dan kontras hierarki tetap jelas.
 */
export function PageHeader({ eyebrow, title, subtitle, action, embedded = false }: PageHeaderProps) {
  const { colors } = useResolvedTheme();
  const safeArea = useSafeAreaInsets();
  const metrics = useMetrics();
  // Ruang atas tepat di bawah pita progressive blur agar judul & tombol header selalu tajam saat y=0.
  const topPadding = safeArea.top + 26;

  return (
    <View
      style={{
        zIndex: 10,
        paddingTop: topPadding,
        paddingBottom: spacing.xs,
        paddingHorizontal: embedded ? 0 : metrics.gutter,
        gap: 2,
        maxWidth: embedded ? undefined : metrics.contentMaxWidth,
        width: '100%',
        alignSelf: 'center',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          {eyebrow ? (
            <AppText
              variant="micro"
              numberOfLines={1}
              style={{ textTransform: 'uppercase', letterSpacing: 1.0, color: colors.accentStrong }}
            >
              {eyebrow}
            </AppText>
          ) : null}
          <AppText
            variant="largeTitle"
            style={{ fontSize: metrics.titleFontSize, lineHeight: Math.round(metrics.titleFontSize * 1.15) }}
            numberOfLines={1}
          >
            {title}
          </AppText>
        </View>
        {action ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>{action}</View> : null}
      </View>
      {subtitle ? (
        <AppText variant="caption" numberOfLines={2} style={{ color: colors.textSecondary, marginTop: 1 }}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}
