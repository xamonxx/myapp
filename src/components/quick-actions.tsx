import { useRouter, type Href } from 'expo-router';
import { View, type ColorValue } from 'react-native';
import Animated from 'react-native-reanimated';

import { radius, spacing, useResolvedTheme, type Palette } from '@/theme';
import { flowIcons, type Glyph } from '@/theme/icons';
import { enterStagger } from '@/theme/motion';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

type QuickAction = {
  label: string;
  icon: Glyph;
  tint: ColorValue;
  soft: ColorValue;
  href: Href;
  hint: string;
};

function buildActions(palette: Palette): QuickAction[] {
  return [
    {
      label: 'Masuk',
      icon: flowIcons.in,
      tint: palette.positive,
      soft: palette.positiveSoft,
      href: { pathname: '/add-transaction', params: { type: 'INCOME' } },
      hint: 'Catat pemasukan baru',
    },
    {
      label: 'Keluar',
      icon: flowIcons.out,
      tint: palette.negative,
      soft: palette.negativeSoft,
      href: { pathname: '/add-transaction', params: { type: 'EXPENSE' } },
      hint: 'Catat pengeluaran baru',
    },
    {
      label: 'Transfer',
      icon: flowIcons.transfer,
      tint: palette.accentPrimary,
      soft: palette.accentSoft,
      href: { pathname: '/add-transaction', params: { type: 'TRANSFER' } },
      hint: 'Pindahkan dana antar rekening',
    },
    {
      label: 'Tabungan',
      icon: 'savings',
      tint: palette.info,
      soft: palette.infoSoft,
      href: '/add-savings',
      hint: 'Buat target tabungan baru',
    },
    {
      label: 'Utang',
      icon: 'debts',
      tint: palette.warning,
      soft: palette.warningSoft,
      href: '/add-debt',
      hint: 'Catat utang atau piutang baru',
    },
    {
      label: 'Rekening',
      icon: 'wallet',
      tint: palette.accentPrimary,
      soft: palette.accentSoft,
      href: '/accounts',
      hint: 'Lihat dan atur saldo rekening',
    },
    {
      label: 'Analisis',
      icon: 'chart-bar',
      tint: palette.accentPrimary,
      soft: palette.accentSoft,
      href: '/analysis',
      hint: 'Buka grafik dan rincian analisis',
    },
    {
      label: 'Riwayat',
      icon: 'transactions',
      tint: palette.accentPrimary,
      soft: palette.accentSoft,
      href: '/transactions',
      hint: 'Lihat seluruh catatan transaksi',
    },
  ];
}

export function QuickActions() {
  const { dark, palette } = useResolvedTheme();
  const router = useRouter();
  const items = buildActions(palette);

  return (
    <View accessibilityRole="menu" style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.xs }}>
      {items.map((action, index) => (
        <Animated.View key={action.label} entering={enterStagger(index)} style={{ width: '25%', paddingHorizontal: 2 }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={action.label}
            accessibilityHint={action.hint}
            haptic="light"
            debounceMs={600}
            scaleTo={0.92}
            dimTo={0.8}
            onPress={() => router.push(action.href)}
            style={{ alignItems: 'center', gap: 5, paddingVertical: spacing.xxs, minHeight: 60, justifyContent: 'center' }}
          >
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: radius.md - 2,
                borderCurve: 'continuous',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: action.soft,
                borderWidth: 1,
                borderColor: dark ? 'rgba(255, 255, 255, 0.08)' : palette.borderSubtle,
              }}
            >
              <AppIcon name={action.icon} size={17} color={action.tint} />
            </View>
            <AppText
              variant="micro"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={{ textAlign: 'center', color: palette.textSecondary }}
            >
              {action.label}
            </AppText>
          </PressableScale>
        </Animated.View>
      ))}
    </View>
  );
}
