import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { View, type ColorValue } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import { flowIcons, type Glyph } from '@/theme/icons';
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

/**
 * Setiap aksi memakai warna semantik yang sama dengan tempat lain di aplikasi:
 * hijau untuk uang masuk, merah untuk keluar, biru untuk tabungan, kuning untuk
 * kewajiban. Warna hanya menyentuh ikonnya — DESIGN.md §3 melarang mewarnai
 * seluruh kartu, dan setiap aksi tetap punya label sehingga maknanya tidak
 * pernah bergantung pada warna saja.
 */
function actions(): QuickAction[] {
  return [
    {
      label: 'Masuk',
      icon: flowIcons.in,
      tint: colors.positive,
      soft: colors.positiveSoft,
      href: { pathname: '/add-transaction', params: { type: 'INCOME' } },
      hint: 'Catat pemasukan baru',
    },
    {
      label: 'Keluar',
      icon: flowIcons.out,
      tint: colors.negative,
      soft: colors.negativeSoft,
      href: { pathname: '/add-transaction', params: { type: 'EXPENSE' } },
      hint: 'Catat pengeluaran baru',
    },
    {
      label: 'Transfer',
      icon: flowIcons.transfer,
      tint: colors.accentPrimary,
      soft: colors.accentSoft,
      href: { pathname: '/add-transaction', params: { type: 'TRANSFER' } },
      hint: 'Pindahkan dana antar rekening',
    },
    {
      label: 'Tabungan',
      icon: 'piggy-bank-outline',
      tint: colors.info,
      soft: colors.infoSoft,
      href: '/add-savings',
      hint: 'Buat target tabungan baru',
    },
    {
      label: 'Utang',
      icon: 'hand-coin-outline',
      tint: colors.warning,
      soft: colors.warningSoft,
      href: '/add-debt',
      hint: 'Catat utang atau piutang baru',
    },
    {
      label: 'Rekening',
      icon: 'wallet-outline',
      tint: colors.accentPrimary,
      soft: colors.accentSoft,
      href: '/accounts',
      hint: 'Lihat dan atur saldo rekening',
    },
    {
      label: 'Analisis',
      icon: 'chart-box-outline',
      tint: colors.accentPrimary,
      soft: colors.accentSoft,
      href: '/analysis',
      hint: 'Buka rincian pengeluaran',
    },
    {
      label: 'Riwayat',
      // Ikon yang sama dengan tab Transaksi, karena tujuannya memang ke sana.
      icon: 'receipt-text-outline',
      tint: colors.accentPrimary,
      soft: colors.accentSoft,
      href: '/transactions',
      hint: 'Lihat seluruh catatan transaksi',
    },
  ];
}

/**
 * Pintasan tepat di bawah Saldo tersedia: begitu pengguna tahu sisa uangnya,
 * setiap tindakan lanjutan ada satu ketukan dari situ.
 *
 * Sengaja grid yang membungkus, bukan daftar bergulir mendatar — versi bergulir
 * menyembunyikan aksi terakhir di luar layar tanpa petunjuk apa pun bahwa aksi
 * itu ada. Delapan aksi mengisi empat kolom menjadi dua baris penuh.
 */
export function QuickActions() {
  const router = useRouter();

  return (
    <View accessibilityRole="menu" style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.sm }}>
      {actions().map((action) => (
        <View key={action.label} style={{ width: '25%', paddingHorizontal: spacing.xxs }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={action.label}
            accessibilityHint={action.hint}
            haptic="light"
            debounceMs={600}
            scaleTo={0.94}
            dimTo={0.7}
            onPress={() => router.push(action.href)}
            style={{ alignItems: 'center', gap: spacing.xxs, paddingVertical: spacing.xxs, minHeight: 68, justifyContent: 'center' }}
          >
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: radius.md,
                borderCurve: 'continuous',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: action.soft,
              }}
            >
              <MaterialCommunityIcons name={action.icon} size={21} color={action.tint} />
            </View>
            <AppText
              variant="micro"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={{ textAlign: 'center', color: colors.textSecondary }}
            >
              {action.label}
            </AppText>
          </PressableScale>
        </View>
      ))}
    </View>
  );
}
