import { useLocalSearchParams, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AccountIcon } from '@/components/account-icon';
import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { ChoiceChips } from '@/components/choice-chips';
import { FinancialAmount } from '@/components/financial-amount';
import { FieldLabel, FIELD_LABEL_GAP, FormField } from '@/components/form-field';
import { FormScreen } from '@/components/form-screen';
import { MoneyInput } from '@/components/money-input';
import { Separator } from '@/components/ui';
import type { Account, AccountType } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { showConfirm, showError, showToast } from '@/stores/feedback-store';
import { spacing, useResolvedTheme } from '@/theme';
import { digitsOnly, formatMoney, parseMoney } from '@/utils/currency';
import { todayIso } from '@/utils/date';

export default function AccountDetailScreen() {
  const { colors } = useResolvedTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const [account, setAccount] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('BANK');
  const [targetBalance, setTargetBalance] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    repository.getAccount(id).then((row) => {
      if (!row) {
        showError('Rekening tidak ditemukan', 'Rekening mungkin sudah tidak tersedia.', [{ text: 'Kembali', onPress: () => router.back() }]);
        return;
      }
      setAccount(row);
      setName(row.name);
      setType(row.type);
      setTargetBalance(row.balance < 0 ? '' : String(row.balance));
    }).catch(() => showError('Rekening belum dimuat', 'Tutup halaman lalu coba lagi.'));
  }, [id, repository]);

  // Field kosong berarti "jangan sentuh saldo", bukan "jadikan Rp 0".
  // Sebelumnya keduanya sama saja: parseMoney('') mengembalikan 0, jadi
  // mengosongkan field lalu menyimpan mencatat penyesuaian sebesar seluruh
  // saldo dan mengosongkan rekening tanpa satu pun konfirmasi.
  const adjustingBalance = targetBalance.trim() !== '';
  const nextBalance = adjustingBalance ? parseMoney(targetBalance) : null;
  const difference = account && nextBalance !== null ? nextBalance - account.balance : 0;

  async function save() {
    if (!account || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await repository.saveAccount(account.id, {
        name,
        type,
        targetBalance: difference === 0 ? undefined : nextBalance ?? undefined,
        date: todayIso(),
        note,
      });
      refresh();
      router.back();
    } catch (error) {
      showError('Perubahan belum disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!account) return;
    showConfirm({
      title: `Hapus ${account.name}?`,
      message: 'Rekening hilang dari daftar dan Saldo Utama. Riwayat transaksinya tetap tersimpan agar laporan tidak berubah.',
      confirmText: 'Hapus',
      destructive: true,
      onConfirm: async () => {
        setDeleting(true);
        try {
          await repository.archiveAccount(account.id);
          refresh();
          showToast(`${account.name} dihapus.`, 'info');
          router.back();
        } catch (error) {
          showError('Rekening belum dihapus', error instanceof Error ? error.message : 'Coba lagi.');
          setDeleting(false);
        }
      },
    });
  }

  return (
    <FormScreen
      footer={<AppButton title="Simpan perubahan" loading={saving} disabled={!account || !name.trim() || deleting} onPress={save} />}
    >
      {account ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <AccountIcon name={name || account.name} type={type} size={48} />
          <View style={{ flex: 1, gap: 3 }}>
            <AppText variant="caption">SALDO TERCATAT</AppText>
            <FinancialAmount value={account.balance} variant="money" adjustsFontSizeToFit numberOfLines={1} />
          </View>
        </Card>
      ) : null}

      <FormField label="Nama rekening" value={name} onChangeText={setName} placeholder="Nama rekening" autoCapitalize="words" maxLength={40} />
      <View style={{ gap: FIELD_LABEL_GAP }}>
        <FieldLabel>Jenis rekening</FieldLabel>
        <ChoiceChips
          items={[
            { value: 'BANK', label: 'Bank' },
            { value: 'EWALLET', label: 'E-wallet' },
            { value: 'CASH', label: 'Tunai' },
            { value: 'OTHER', label: 'Lainnya' },
          ]}
          value={type}
          onChange={setType}
        />
      </View>
      <View style={{ gap: FIELD_LABEL_GAP }}>
        <MoneyInput
          label="Sesuaikan saldo menjadi"
          allowZero
          value={targetBalance}
          onChangeText={(value) => setTargetBalance(digitsOnly(value))}
          hint={account ? `Saldo tercatat sekarang ${formatMoney(account.balance)}` : undefined}
        />
        <AppText variant="caption" style={{ color: difference !== 0 ? colors.accent : colors.secondaryLabel }}>
          {!adjustingBalance
            ? 'Field dikosongkan, jadi saldo rekening dibiarkan apa adanya. Isi angkanya bila ingin dicocokkan.'
            : difference === 0
              ? 'Sama dengan saldo tercatat, tidak ada penyesuaian yang dibuat.'
              : `Selisih ${difference > 0 ? 'ditambahkan' : 'dikurangi'} ${formatMoney(Math.abs(difference))} sebagai catatan penyesuaian.`}
        </AppText>
        <AppText variant="caption" style={{ color: colors.secondaryLabel }}>
          Masukkan saldo nyata yang terlihat di bank atau e-wallet.
        </AppText>
      </View>
      <FormField label="Catatan opsional" value={note} onChangeText={setNote} placeholder="Contoh: cocokkan dengan mutasi bank" />
      <Separator />
      <View style={{ gap: spacing.sm }}>
        <AppButton title="Hapus rekening" variant="destructive" loading={deleting} disabled={!account || saving} onPress={confirmDelete} />
        <AppText variant="caption" style={{ color: colors.secondaryLabel, textAlign: 'center' }}>
          Riwayat transaksi tetap disimpan agar laporan keuangan tidak berubah.
        </AppText>
      </View>
    </FormScreen>
  );
}
