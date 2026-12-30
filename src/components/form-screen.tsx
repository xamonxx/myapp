import { useIsFocused } from '@react-navigation/native';
import { useState, type PropsWithChildren, type ReactNode } from 'react';
import { Platform, View, type ViewStyle } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useResolvedTheme } from '@/theme';
import { FeedbackHost } from './feedback-host';
import { ScreenScaffold, useScreenInsets } from './screen-scaffold';

export function FormScreen({ children, footer }: PropsWithChildren<{ footer?: ReactNode }>) {
  const { palette } = useResolvedTheme();
  const { formContentStyle, plainScrollPadding } = useScreenInsets();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const [footerHeight, setFooterHeight] = useState(0);

  const webFooterGlass =
    Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(20px) saturate(150%)', WebkitBackdropFilter: 'blur(20px) saturate(150%)' } as unknown as ViewStyle)
      : null;

  return (
    <ScreenScaffold topBlur={false} bottomBlur={false}>
      <KeyboardAwareScrollView
        bottomOffset={footer ? footerHeight + spacing.sm : spacing.lg}
        contentInsetAdjustmentBehavior="automatic"
        bounces={false}
        overScrollMode="never"
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          formContentStyle,
          { paddingTop: spacing.sm, paddingBottom: footer ? spacing.md : plainScrollPadding, gap: spacing.sm },
        ]}
      >
        {children}
      </KeyboardAwareScrollView>

      {footer ? (
        <KeyboardStickyView
          onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
          style={[
            {
              zIndex: 20,
              borderTopWidth: 1,
              borderTopColor: palette.glassBorder,
              backgroundColor: palette.navigationGlassFill,
            },
            webFooterGlass,
          ]}
        >
          <View style={[formContentStyle, { paddingTop: spacing.sm, paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
            {footer}
          </View>
        </KeyboardStickyView>
      ) : null}
      <FeedbackHost priority={1} active={focused} />
    </ScreenScaffold>
  );
}
