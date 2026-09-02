import type { PropsWithChildren, ReactNode } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';
import { FeedbackHost } from './feedback-host';
import { ScreenScaffold, useScreenInsets } from './screen-scaffold';

/**
 * Wadah bersama untuk layar formulir dan sheet. Sebelumnya tiap layar membangun
 * KeyboardAvoidingView sendiri, sehingga jarak, permukaan, dan perilaku keyboard
 * berbeda dari layar utama.
 *
 * `footer` dirender di luar ScrollView. Sebelumnya tombol simpan ikut mengalir
 * bersama isi formulir, jadi di formulir panjang seperti "Transaksi baru" ia
 * jatuh di bawah lipatan — persis kesalahan "CTA di luar thumb zone".
 */
export function FormScreen({ children, footer }: PropsWithChildren<{ footer?: ReactNode }>) {
  const { contentStyle, plainScrollPadding } = useScreenInsets();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();

  return (
    <ScreenScaffold>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          bounces={false}
          overScrollMode="never"
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            contentStyle,
            { paddingTop: spacing.md, paddingBottom: footer ? spacing.lg : plainScrollPadding, gap: spacing.md },
          ]}
        >
          {children}
        </ScrollView>

        {footer ? (
          <View style={{ borderTopWidth: 1, borderTopColor: colors.borderSubtle, backgroundColor: colors.canvas }}>
            <View style={[contentStyle, { paddingTop: spacing.sm, paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
              {footer}
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
      <FeedbackHost priority={1} active={focused} />
    </ScreenScaffold>
  );
}
