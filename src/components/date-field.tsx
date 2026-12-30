import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { font, radius, spacing, useResolvedTheme } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { ENTER_SOFT, SPRING_SNAPPY } from '@/theme/motion';
import { formatDate, formatFullDate, formatMonthLabel, isoDaysAgo, monthKey, todayIso } from '@/utils/date';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { FieldLabel, FieldSurface, FIELD_LABEL_GAP } from './form-field';
import { PressableScale } from './pressable-scale';

const WEEKDAYS = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];
const pad = (value: number) => String(value).padStart(2, '0');

function toIso(year: number, month: number, day: number) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function shiftMonth(key: string, offset: number) {
  const [year, month] = key.split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return monthKey();
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
}

function buildGrid(key: string) {
  const [year, month] = key.split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return [];
  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: firstWeekday }, () => null);
  for (let day = 1; day <= total; day += 1) cells.push(toIso(year, month, day));
  return cells;
}

type DateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
};

export function DateField({ label, value, onChange, optional = false }: DateFieldProps) {
  const { palette } = useResolvedTheme();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => (value ? value.slice(0, 7) : monthKey()));
  const cells = useMemo(() => buildGrid(cursor), [cursor]);
  const today = todayIso();
  const yesterday = isoDaysAgo(1, today);
  const display = value ? formatDate(value) : optional ? 'Tidak ditentukan' : 'Pilih tanggal';
  const chevronDeg = useSharedValue(0);

  useEffect(() => {
    chevronDeg.set(withSpring(open ? 180 : 0, SPRING_SNAPPY));
  }, [chevronDeg, open]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${chevronDeg.get()}deg` }],
  }));

  function choose(next: string) {
    onChange(next);
    setOpen(false);
  }

  return (
    <View style={{ gap: FIELD_LABEL_GAP }}>
      <FieldLabel active={open}>{label}</FieldLabel>

      <FieldSurface focused={open}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${display}`}
          accessibilityHint="Membuka pemilih tanggal"
          scaleTo={0.99}
          dimTo={0.82}
          onPress={() => {
            setCursor(value ? value.slice(0, 7) : monthKey());
            setOpen(true);
          }}
          style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2, paddingHorizontal: spacing.sm + 2 }}
        >
          <AppIcon name={uiIcons.calendar} size={15} color={palette.accentPrimary} />
          <AppText variant="body" style={{ flex: 1, color: value ? palette.textPrimary : palette.textTertiary }}>
            {display}
          </AppText>
          <Animated.View style={chevronStyle}>
            <AppIcon name={uiIcons.chevronDown} size={15} color={open ? palette.accentPrimary : palette.textSecondary} />
          </Animated.View>
        </PressableScale>
      </FieldSurface>

      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
          <QuickChip label="Hari ini" onPress={() => choose(today)} />
          <QuickChip label="Kemarin" onPress={() => choose(yesterday)} />
          {optional ? <QuickChip label="Tanpa tanggal" onPress={() => choose('')} /> : null}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Bulan sebelumnya"
            scaleTo={0.88}
            onPress={() => setCursor((key) => shiftMonth(key, -1))}
            style={{
              width: 36,
              height: 36,
              borderRadius: radius.full,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: palette.surfaceSecondary,
              borderWidth: 1,
              borderColor: palette.borderSubtle,
            }}
          >
            <AppIcon name={uiIcons.chevronLeft} size={18} color={palette.textPrimary} />
          </PressableScale>
          <AppText variant="headline" style={{ flex: 1, textAlign: 'center' }}>
            {formatMonthLabel(cursor)}
          </AppText>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Bulan berikutnya"
            scaleTo={0.88}
            onPress={() => setCursor((key) => shiftMonth(key, 1))}
            style={{
              width: 36,
              height: 36,
              borderRadius: radius.full,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: palette.surfaceSecondary,
              borderWidth: 1,
              borderColor: palette.borderSubtle,
            }}
          >
            <AppIcon name={uiIcons.chevronRight} size={18} color={palette.textPrimary} />
          </PressableScale>
        </View>

        <View style={{ flexDirection: 'row' }}>
          {WEEKDAYS.map((day, index) => (
            <AppText key={`${day}-${index}`} variant="micro" style={{ flex: 1, textAlign: 'center' }}>
              {day}
            </AppText>
          ))}
        </View>

        <Animated.View key={cursor} entering={ENTER_SOFT} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cells.map((iso, index) => {
            if (!iso) return <View key={`blank-${index}`} style={{ width: '14.28%', height: 40 }} />;
            const selected = iso === value;
            const isToday = iso === today;
            return (
              <View key={iso} style={{ width: '14.28%', height: 40, padding: 2 }}>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={formatFullDate(iso)}
                  scaleTo={0.88}
                  hitSlop={0}
                  onPress={() => choose(iso)}
                  containerStyle={{ flex: 1 }}
                  style={{
                    flex: 1,
                    borderRadius: radius.sm,
                    borderCurve: 'continuous',
                    overflow: 'hidden',
                    borderWidth: isToday && !selected ? 1 : 0,
                    borderColor: palette.accentPrimary,
                  }}
                >
                  {selected ? (
                    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.accentPrimary }}>
                      <AppText variant="subhead" style={{ color: palette.onAccent, fontFamily: font.semibold }}>
                        {Number(iso.slice(8, 10))}
                      </AppText>
                    </View>
                  ) : (
                    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                      <AppText
                        variant="subhead"
                        style={{
                          color: palette.textPrimary,
                          fontFamily: isToday ? font.semibold : font.regular,
                        }}
                      >
                        {Number(iso.slice(8, 10))}
                      </AppText>
                    </View>
                  )}
                </PressableScale>
              </View>
            );
          })}
        </Animated.View>
      </BottomSheet>
    </View>
  );
}

function QuickChip({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette } = useResolvedTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      scaleTo={0.94}
      onPress={onPress}
      style={{
        minHeight: 34,
        justifyContent: 'center',
        paddingHorizontal: spacing.sm + 2,
        borderRadius: radius.full,
        borderCurve: 'continuous',
        backgroundColor: palette.accentSoft,
        borderWidth: 1,
        borderColor: palette.glassBorder,
      }}
    >
      <AppText variant="caption" style={{ color: palette.accentPrimary, fontFamily: font.semibold }}>
        {label}
      </AppText>
    </PressableScale>
  );
}
