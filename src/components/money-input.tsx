import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, Text, TextInput, type TextInputProps, View } from 'react-native';

import { colors, font, radius, spacing, type } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { useMetrics } from '@/theme/responsive';
import { clampAmountInput, formatCompactMoney, formatMoney, formatMoneyInput, MAX_AMOUNT, MAX_AMOUNT_DIGITS } from '@/utils/currency';
import { AppText } from './app-text';
import { FieldLabel, FieldSurface, FIELD_LABEL_GAP } from './form-field';
import { PressableScale } from './pressable-scale';

/** Nominal siap pakai, misalnya "LUNAS" atau "Seperti terakhir". */
export type AmountShortcut = { label: string; value: number };

/** Lebar terkecil area angka, cukup untuk "0" beserta caret-nya. */
const MIN_FIELD = 36;
/** Ruang di ujung angka supaya caret punya tempat berdiri. */
const CARET_ROOM = 8;

type MoneyInputProps = Omit<TextInputProps, 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (value: string) => void;
  /** Ditulis di sini, bukan diulang oleh tiap layar formulir. */
  label?: string;
  /** Pintasan nominal, dirender menempel di dasar field. */
  shortcuts?: AmountShortcut[];
  /** Pesan galat dari layar, misalnya "Melebihi sisa utang". */
  error?: string | null;
  /** Keterangan tambahan saat tidak ada galat. */
  hint?: string;
};

/**
 * `TextInput` tidak punya `adjustsFontSizeToFit`, jadi penyusutannya dihitung
 * dari panjang teks yang benar-benar tampil (sudah ada pemisah ribuan). Tanpa
 * ini, nominal ratusan juta akan terpotong di tengah field.
 */
function fitScale(displayLength: number) {
  if (displayLength > 15) return 0.66;
  if (displayLength > 12) return 0.78;
  if (displayLength > 9) return 0.9;
  return 1;
}

/**
 * Perkiraan lebar teks, sengaja dibuat sedikit berlebih.
 *
 * Ini dipakai selama hasil ukur untuk teks yang sedang tampil belum tersedia,
 * yaitu tepat pada frame ketika pengguna menekan satu angka baru. Karena itu ia
 * harus menjadi batas atas: kalau kurang, box-nya lebih sempit daripada isinya
 * dan angkanya terpotong di sisi kiri. Angka Geist Bold beradvance sekitar
 * 0,6 em dan titik pemisah sekitar 0,26 em; keduanya dibulatkan ke atas.
 */
function estimateWidth(text: string, fontSize: number) {
  let width = 0;
  for (const character of text) width += character === '.' ? fontSize * 0.34 : fontSize * 0.62;
  return Math.ceil(width);
}

/**
 * Satu baris umpan balik di bawah angka, dengan urutan kepentingan yang tetap:
 * galat lebih dulu, lalu peringatan batas, lalu pembacaan ringkas.
 *
 * Pembacaan ringkas ("Rp 1,2 M") ada karena deretan digit panjang sulit dibaca
 * sekilas — mudah sekali salah satu digit dan tidak sadar sampai tersimpan.
 * Baru muncul dari satu juta ke atas; di bawah itu ia hanya mengulang angka
 * yang sudah terbaca jelas.
 */
function buildFeedback({ amount, digits, error, hint }: { amount: number; digits: number; error?: string | null; hint?: string }) {
  if (error) return { text: error, tint: colors.negative, icon: 'alert-circle-outline' as Glyph };
  if (digits >= MAX_AMOUNT_DIGITS) {
    return { text: `Batas nominal ${formatMoney(MAX_AMOUNT)}.`, tint: colors.warning, icon: 'information-outline' as Glyph };
  }
  if (amount >= 1_000_000) {
    return { text: formatCompactMoney(amount), tint: colors.textSecondary, icon: 'equal' as Glyph };
  }
  if (hint) return { text: hint, tint: colors.textSecondary, icon: 'information-outline' as Glyph };
  return null;
}

function ShortcutChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Isi nominal ${label}`}
      haptic="light"
      scaleTo={0.94}
      dimTo={0.7}
      // Tinggi terlihat 34, area sentuh 50 lewat hitSlop. Chip setinggi 44 tepat
      // di bawah field nominal akan mengembalikan bulk yang baru saja dipangkas.
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      onPress={onPress}
      style={{
        minHeight: 34,
        justifyContent: 'center',
        paddingHorizontal: spacing.sm,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: active ? colors.accentPrimary : colors.surfaceSelected,
      }}
    >
      <AppText variant="caption" numberOfLines={1} style={{ color: active ? colors.onAccent : colors.accentPrimary, fontFamily: font.semibold }}>
        {label}
      </AppText>
    </PressableScale>
  );
}

/**
 * Nominal tetap jadi fokus visual formulir (DESIGN.md §6), tapi ukurannya
 * diturunkan dari skala hero Ringkasan ke skala field: dengan 98 px tinggi dan
 * angka 42 px, satu field ini memakan seperempat layar 360 dp.
 *
 * "Rp" dan angkanya dipusatkan sebagai satu grup. Itu tidak bisa dicapai dengan
 * `flex: 1` plus `textAlign: center` — input akan memakan seluruh sisa baris
 * sehingga "Rp" terdorong ke tepi kiri, jauh dari angkanya, dan saat field
 * kosong caret berkedip sendirian di tepi kanan. Karena `TextInput` tidak bisa
 * menyusut ke lebar isinya, lebar itu diukur lebih dulu oleh teks bayangan.
 */
export function MoneyInput({ value, onChangeText, label, shortcuts, error, hint, ...props }: MoneyInputProps) {
  const metrics = useMetrics();
  const display = formatMoneyInput(value);
  const fontSize = Math.round(metrics.moneyFieldFontSize * fitScale(display.length));
  const current = Number(value || '0');
  const usable = shortcuts?.filter((item) => Number.isSafeInteger(item.value) && item.value > 0) ?? [];
  // Hasil ukur disimpan bersama teks yang diukur. Menyimpan angkanya saja
  // membuat box memakai lebar teks sebelumnya pada frame pertama setelah satu
  // digit ditambahkan — box tertinggal satu karakter dari isinya, dan angkanya
  // terpotong di sisi kiri sepanjang pengetikan.
  const [probe, setProbe] = useState({ text: '', width: 0 });
  const probed = display || '0';
  const measured = probe.text === probed ? probe.width : 0;

  const numberStyle = {
    fontSize,
    lineHeight: Math.round(fontSize * 1.16),
    letterSpacing: -0.8,
  } as const;

  // MIN_FIELD menjaga field kosong tetap punya ruang untuk "0" dan caret-nya.
  const estimated = estimateWidth(probed, fontSize);
  const numberWidth = Math.max(measured, estimated, MIN_FIELD) + CARET_ROOM;

  const feedback = buildFeedback({ amount: current, digits: value.length, error, hint });

  const field = (
    <FieldSurface>
      <View style={{ minHeight: 68, justifyContent: 'center', paddingHorizontal: spacing.md }}>
        {/*
          Pengukur harus hidup di sini, bukan di dalam pembungkus input.
          Elemen absolute mengambil lebar tersedia dari containing block-nya; di
          dalam pembungkus yang lebarnya justru ditentukan hasil ukur, ruang yang
          tersedia mulai dari nol dan tidak pernah bisa tumbuh — teks terpotong,
          hasil ukur tetap nol, dan field-nya mengkerut jadi tidak bisa diketik.
          Di sini induknya selebar field, jadi teks terukur pada lebar aslinya.
        */}
        <Text
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          numberOfLines={1}
          onLayout={(event) => setProbe({ text: probed, width: event.nativeEvent.layout.width })}
          style={[type.financialHero, numberStyle, { position: 'absolute', left: 0, top: 0, opacity: 0 }]}
        >
          {/* Placeholder ikut diukur supaya field kosong tidak mengkerut. */}
          {probed}
        </Text>

        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: spacing.xs }}>
          <AppText variant="headline" style={{ color: colors.accentPrimary }}>Rp</AppText>
          <TextInput
            accessibilityLabel={label ?? 'Nominal'}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={colors.textTertiary}
            selectionColor={colors.accentPrimary}
            numberOfLines={1}
            style={[type.financialHero, numberStyle, { width: numberWidth, maxWidth: '100%', padding: 0, color: colors.textPrimary, textAlign: 'center' }]}
            value={display}
            // Pembersihan dilakukan di sini, bukan di tiap layar: nilai di luar
            // batas tidak pernah sempat sampai ke state mana pun.
            onChangeText={(text) => onChangeText(clampAmountInput(text))}
            {...props}
          />
        </View>
      </View>

      {feedback ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, paddingHorizontal: spacing.md, paddingBottom: spacing.sm }}>
          <MaterialCommunityIcons name={feedback.icon} size={13} color={feedback.tint} />
          <AppText variant="caption" numberOfLines={2} style={{ flex: 1, color: feedback.tint }}>{feedback.text}</AppText>
        </View>
      ) : null}

      {usable.length ? (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
          <ScrollView
            horizontal
            bounces={false}
            overScrollMode="never"
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}
          >
            {usable.map((item) => (
              <ShortcutChip
                key={`${item.label}-${item.value}`}
                label={item.label}
                active={current === item.value}
                onPress={() => onChangeText(String(item.value))}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
    </FieldSurface>
  );

  if (!label) return field;
  return (
    <View style={{ gap: FIELD_LABEL_GAP }}>
      <FieldLabel>{label}</FieldLabel>
      {field}
    </View>
  );
}
