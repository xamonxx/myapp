import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { colors, font, radius, spacing } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { formatMonthLabel, formatMonthShort, monthKey } from '@/utils/date';
import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { PressableScale } from './pressable-scale';

/** Semua pilihan di dalam sheet memakai lengkung yang sama agar terbaca satu sistem. */
const OPTION_RADIUS = 14;

const MONTHS = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0'));

/** `YYYY` untuk setahun penuh, `YYYY-MM` untuk sebulan, null untuk seluruh waktu. */
export function periodLabel(period: string | null) {
  if (!period) return 'Seluruh waktu';
  if (period.length === 4) return `Tahun ${period}`;
  return formatMonthLabel(period);
}

type PeriodPickerProps = {
  value: string | null;
  onChange: (period: string | null) => void;
  /** Bulan yang benar-benar punya catatan, dari `listTransactionMonths()`. */
  available: string[];
};

export function PeriodPicker({ value, onChange, available }: PeriodPickerProps) {
  const [open, setOpen] = useState(false);
  const currentYear = monthKey().slice(0, 4);
  const [year, setYear] = useState(() => (value ? value.slice(0, 4) : currentYear));

  // Tahun yang ditawarkan berasal dari data, ditambah tahun berjalan supaya
  // pengguna baru tetap punya pilihan yang masuk akal.
  const years = useMemo(() => {
    const set = new Set(available.map((month) => month.slice(0, 4)));
    set.add(currentYear);
    return [...set].sort((a, b) => Number(b) - Number(a));
  }, [available, currentYear]);

  const recorded = useMemo(() => new Set(available), [available]);

  function choose(period: string | null) {
    onChange(period);
    setOpen(false);
  }

  return (
    <>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Periode: ${periodLabel(value)}. Ubah periode.`}
        dimTo={0.75}
        onPress={() => { setYear(value ? value.slice(0, 4) : currentYear); setOpen(true); }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.xs,
          minHeight: 44,
          paddingHorizontal: spacing.md,
          borderRadius: radius.full,
          backgroundColor: value ? colors.surfaceSelected : colors.surfaceSecondary,
        }}
      >
        <MaterialCommunityIcons name={uiIcons.calendarMonth} size={17} color={value ? colors.accentPrimary : colors.textSecondary} />
        <AppText variant="subhead" numberOfLines={1} style={{ color: value ? colors.accentPrimary : colors.textSecondary, fontFamily: font.semibold }}>
          {periodLabel(value)}
        </AppText>
        <MaterialCommunityIcons name={uiIcons.chevronDown} size={17} color={value ? colors.accentPrimary : colors.textSecondary} />
      </PressableScale>

      <BottomSheet visible={open} title="Pilih periode" onClose={() => setOpen(false)}>
        <PressableScale
          accessibilityRole="button"
          accessibilityState={{ selected: value === null }}
          onPress={() => choose(null)}
          style={{
            minHeight: 48,
            justifyContent: 'center',
            paddingHorizontal: spacing.md,
            borderRadius: OPTION_RADIUS,
            backgroundColor: value === null ? colors.surfaceSelected : colors.surfaceSecondary,
          }}
        >
          <AppText variant="headline" style={{ color: value === null ? colors.accentPrimary : colors.textPrimary }}>Seluruh waktu</AppText>
        </PressableScale>

        <View style={{ gap: spacing.sm }}>
          <AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Tahun</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {years.map((item) => {
              const selected = item === year;
              return (
                <PressableScale
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Tahun ${item}`}
                  onPress={() => setYear(item)}
                  style={{
                    minHeight: 44,
                    justifyContent: 'center',
                    paddingHorizontal: spacing.md,
                    borderRadius: OPTION_RADIUS,
                    backgroundColor: selected ? colors.accentPrimary : colors.surfaceSecondary,
                  }}
                >
                  <AppText variant="subhead" style={{ fontFamily: font.semibold, color: selected ? colors.onAccent : colors.textSecondary }}>{item}</AppText>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>

        <PressableScale
          accessibilityRole="button"
          accessibilityState={{ selected: value === year }}
          accessibilityLabel={`Seluruh tahun ${year}`}
          onPress={() => choose(year)}
          style={{
            minHeight: 44,
            justifyContent: 'center',
            paddingHorizontal: spacing.md,
            borderRadius: OPTION_RADIUS,
            backgroundColor: value === year ? colors.surfaceSelected : 'transparent',
            borderWidth: 1,
            borderColor: colors.borderSubtle,
          }}
        >
          <AppText variant="subhead" style={{ fontFamily: font.semibold, color: value === year ? colors.accentPrimary : colors.textSecondary }}>
            Seluruh tahun {year}
          </AppText>
        </PressableScale>

        <View style={{ gap: spacing.sm }}>
          <AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Bulan</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {MONTHS.map((month) => {
              const period = `${year}-${month}`;
              const selected = value === period;
              // Bulan tanpa catatan tetap bisa dipilih, tapi ditandai lebih
              // redup supaya pengguna tahu di mana datanya berada.
              const hasData = recorded.has(period);
              return (
                <View key={period} style={{ width: '25%', padding: 3 }}>
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${formatMonthLabel(period)}${hasData ? '' : ', tanpa catatan'}`}
                    hitSlop={0}
                    onPress={() => choose(period)}
                    containerStyle={{ flex: 1 }}
                    style={{
                      minHeight: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: OPTION_RADIUS,
                      borderCurve: 'continuous',
                      backgroundColor: selected ? colors.accentPrimary : colors.surfaceSecondary,
                      opacity: selected || hasData ? 1 : 0.45,
                    }}
                  >
                    <AppText variant="subhead" style={{ fontFamily: selected ? font.bold : font.medium, color: selected ? colors.onAccent : colors.textPrimary }}>
                      {formatMonthShort(period)}
                    </AppText>
                  </PressableScale>
                </View>
              );
            })}
          </View>
        </View>
      </BottomSheet>
    </>
  );
}
