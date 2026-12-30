import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { font, radius, spacing, useResolvedTheme } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { formatMonthLabel, formatMonthShort, monthKey } from '@/utils/date';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { PressableScale } from './pressable-scale';

const OPTION_RADIUS = 12;
const MONTHS = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0'));

export function periodLabel(period: string | null) {
  if (!period) return 'Seluruh waktu';
  if (period.length === 4) return `Tahun ${period}`;
  return formatMonthLabel(period);
}

type PeriodPickerProps = {
  value: string | null;
  onChange: (period: string | null) => void;
  available: string[];
};

export function PeriodPicker({ value, onChange, available }: PeriodPickerProps) {
  const { colors } = useResolvedTheme();
  const [open, setOpen] = useState(false);
  const currentYear = monthKey().slice(0, 4);
  const [year, setYear] = useState(() => (value ? value.slice(0, 4) : currentYear));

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
        dimTo={0.78}
        onPress={() => { setYear(value ? value.slice(0, 4) : currentYear); setOpen(true); }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.xs,
          minHeight: 36,
          paddingHorizontal: spacing.sm,
          borderRadius: radius.sm,
          borderCurve: 'continuous',
          backgroundColor: value ? colors.surfaceSelected : colors.surfaceSecondary,
          borderWidth: 1,
          borderColor: value ? colors.accentPrimary : colors.borderSubtle,
        }}
      >
        <AppIcon name={uiIcons.calendarMonth} size={15} color={value ? colors.accentPrimary : colors.textSecondary} />
        <AppText variant="caption" numberOfLines={1} style={{ color: value ? colors.accentPrimary : colors.textSecondary, fontFamily: font.semibold }}>
          {periodLabel(value)}
        </AppText>
        <AppIcon name={uiIcons.chevronDown} size={15} color={value ? colors.accentPrimary : colors.textSecondary} />
      </PressableScale>

      <BottomSheet visible={open} title="Pilih periode" onClose={() => setOpen(false)}>
        <PressableScale
          accessibilityRole="button"
          accessibilityState={{ selected: value === null }}
          onPress={() => choose(null)}
          style={{
            minHeight: 44,
            justifyContent: 'center',
            paddingHorizontal: spacing.md,
            borderRadius: OPTION_RADIUS,
            backgroundColor: value === null ? colors.surfaceSelected : colors.surfaceSecondary,
            borderWidth: 1,
            borderColor: value === null ? colors.accentPrimary : colors.borderSubtle,
          }}
        >
          <AppText variant="headline" style={{ color: value === null ? colors.accentPrimary : colors.textPrimary }}>Seluruh waktu</AppText>
        </PressableScale>

        <View style={{ gap: spacing.xs }}>
          <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>Tahun</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {years.map((item) => {
              const selected = item === year;
              return (
                <PressableScale
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setYear(item)}
                  style={{
                    minHeight: 36,
                    paddingHorizontal: spacing.md,
                    justifyContent: 'center',
                    borderRadius: OPTION_RADIUS,
                    backgroundColor: selected ? colors.accentPrimary : colors.surfaceSecondary,
                    borderWidth: 1,
                    borderColor: selected ? colors.accentPrimary : colors.borderSubtle,
                  }}
                >
                  <AppText variant="caption" style={{ color: selected ? colors.onAccent : colors.textPrimary, fontFamily: font.semibold }}>
                    {item}
                  </AppText>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>

        <PressableScale
          accessibilityRole="button"
          accessibilityState={{ selected: value === year }}
          onPress={() => choose(year)}
          style={{
            minHeight: 42,
            justifyContent: 'center',
            paddingHorizontal: spacing.md,
            borderRadius: OPTION_RADIUS,
            backgroundColor: value === year ? colors.surfaceSelected : colors.surfaceSecondary,
            borderWidth: 1,
            borderColor: value === year ? colors.accentPrimary : colors.borderSubtle,
          }}
        >
          <AppText variant="subhead" style={{ color: value === year ? colors.accentPrimary : colors.textPrimary, fontFamily: font.semibold }}>
            Sepanjang tahun {year}
          </AppText>
        </PressableScale>

        <View style={{ gap: spacing.xs }}>
          <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>Bulan di {year}</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {MONTHS.map((month) => {
              const key = `${year}-${month}`;
              const selected = value === key;
              const hasData = recorded.has(key);
              return (
                <PressableScale
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  containerStyle={{ width: '22.5%', flexGrow: 1 }}
                  onPress={() => choose(key)}
                  style={{
                    minHeight: 40,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: OPTION_RADIUS,
                    backgroundColor: selected ? colors.accentPrimary : colors.surfaceSecondary,
                    borderWidth: 1,
                    borderColor: selected ? colors.accentPrimary : hasData ? colors.borderStrong : colors.borderSubtle,
                    opacity: hasData || selected ? 1 : 0.52,
                  }}
                >
                  <AppText
                    variant="caption"
                    style={{
                      color: selected ? colors.onAccent : colors.textPrimary,
                      fontFamily: selected || hasData ? font.semibold : font.regular,
                    }}
                  >
                    {formatMonthShort(key)}
                  </AppText>
                </PressableScale>
              );
            })}
          </View>
        </View>
      </BottomSheet>
    </>
  );
}
