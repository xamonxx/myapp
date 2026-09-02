import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { colors, font, radius, spacing } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { formatDate, formatFullDate, formatMonthLabel, isoDaysAgo, monthKey, todayIso } from '@/utils/date';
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
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
}

/** Sel kalender: kotak kosong sebagai pengisi, atau tanggal yang bisa dipilih. */
function buildGrid(key: string) {
  const [year, month] = key.split('-').map(Number);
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
  /** Mengizinkan nilai kosong, untuk jatuh tempo dan tenggat. */
  optional?: boolean;
};

export function DateField({ label, value, onChange, optional = false }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => (value ? value.slice(0, 7) : monthKey()));
  const cells = useMemo(() => buildGrid(cursor), [cursor]);
  // Keduanya diturunkan dari tanggal lokal yang sama. Sebelumnya "Kemarin"
  // dihitung lewat UTC, jadi antara tengah malam dan pergeseran zona waktu
  // (00:00–06:59 di WIB) ia melompat dua hari ke belakang.
  const today = todayIso();
  const yesterday = isoDaysAgo(1, today);

  const display = value ? formatDate(value) : optional ? 'Tidak ditentukan' : 'Pilih tanggal';

  function choose(next: string) {
    onChange(next);
    setOpen(false);
  }

  return (
    <View style={{ gap: FIELD_LABEL_GAP }}>
      <FieldLabel>{label}</FieldLabel>

      <FieldSurface>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${display}`}
          accessibilityHint="Membuka pemilih tanggal"
          scaleTo={0.99}
          dimTo={0.8}
          onPress={() => { setCursor(value ? value.slice(0, 7) : monthKey()); setOpen(true); }}
          style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md }}
        >
          <MaterialCommunityIcons name={uiIcons.calendar} size={19} color={colors.accent} />
          <AppText variant="body" style={{ flex: 1, color: value ? colors.label : colors.secondaryLabel }}>{display}</AppText>
          <MaterialCommunityIcons name={uiIcons.chevronDown} size={20} color={colors.secondaryLabel} />
        </PressableScale>
      </FieldSurface>

      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
          <QuickChip label="Hari ini" onPress={() => choose(today)} />
          <QuickChip label="Kemarin" onPress={() => choose(yesterday)} />
          {optional ? <QuickChip label="Tanpa tanggal" onPress={() => choose('')} /> : null}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <PressableScale accessibilityRole="button" accessibilityLabel="Bulan sebelumnya" scaleTo={0.88} onPress={() => setCursor((key) => shiftMonth(key, -1))} style={{ width: 40, height: 40, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft }}>
            <MaterialCommunityIcons name="chevron-left" size={22} color={colors.accent} />
          </PressableScale>
          <AppText variant="headline" style={{ flex: 1, textAlign: 'center' }}>{formatMonthLabel(cursor)}</AppText>
          <PressableScale accessibilityRole="button" accessibilityLabel="Bulan berikutnya" scaleTo={0.88} onPress={() => setCursor((key) => shiftMonth(key, 1))} style={{ width: 40, height: 40, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft }}>
            <MaterialCommunityIcons name="chevron-right" size={22} color={colors.accent} />
          </PressableScale>
        </View>

        <View style={{ flexDirection: 'row' }}>
          {WEEKDAYS.map((day, index) => (
            <AppText key={`${day}-${index}`} variant="micro" style={{ flex: 1, textAlign: 'center' }}>{day}</AppText>
          ))}
        </View>

        <View key={cursor} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cells.map((iso, index) => {
            if (!iso) return <View key={`blank-${index}`} style={{ width: `${100 / 7}%`, height: 44 }} />;
            const selected = iso === value;
            const isToday = iso === today;
            return (
              <View key={iso} style={{ width: `${100 / 7}%`, height: 44, padding: 2 }}>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={formatFullDate(iso)}
                  scaleTo={0.88}
                  hitSlop={0}
                  onPress={() => choose(iso)}
                  containerStyle={{ flex: 1 }}
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: selected ? colors.accent : 'transparent', borderWidth: isToday && !selected ? 1 : 0, borderColor: colors.accent }}
                >
                  <AppText variant="subhead" style={{ color: selected ? colors.onAccent : colors.label, fontFamily: selected || isToday ? font.bold : font.regular }}>
                    {Number(iso.slice(8, 10))}
                  </AppText>
                </PressableScale>
              </View>
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}

function QuickChip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="button"
      scaleTo={0.95}
      onPress={onPress}
      style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.full, backgroundColor: colors.accentSoft }}
    >
      <AppText variant="subhead" style={{ color: colors.accent, fontFamily: font.semibold }}>{label}</AppText>
    </PressableScale>
  );
}
