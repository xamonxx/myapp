import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Switch, View } from 'react-native';

import type { SelectedRecipient, TransferRecipient } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { colors, spacing } from '@/theme';
import { maskAccountNumber, normalizeRecipient } from '@/utils/recipient';
import { AppButton } from './app-button';
import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { ChoiceChips } from './choice-chips';
import { DataLoadError } from './data-load-error';
import { FieldLabel, FieldSurface, FormField } from './form-field';
import { PressableScale } from './pressable-scale';

const BANKS = ['BCA', 'BRI', 'BNI', 'MANDIRI', 'BSI'].map((bank) => ({ value: bank, label: bank }));

export function RecipientSelector({ value, onChange }: { value: SelectedRecipient | null; onChange: (value: SelectedRecipient | null) => void }) {
  const repository = useRepository();
  const [open, setOpen] = useState(false);
  const [recipients, setRecipients] = useState<TransferRecipient[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [deleting, setDeleting] = useState<TransferRecipient | null>(null);
  const [bank, setBank] = useState('');
  const [number, setNumber] = useState('');
  const [holder, setHolder] = useState('');
  const [saveRecipient, setSaveRecipient] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  async function load() {
    setLoading(true);
    setLoadError(false);
    try { setRecipients(await repository.listTransferRecipients()); }
    catch { setLoadError(true); }
    finally { setLoading(false); }
  }

  function edit(recipient?: SelectedRecipient) {
    setEditingId(recipient?.id);
    setBank(recipient?.bank_name ?? '');
    setNumber(recipient?.account_number ?? '');
    setHolder(recipient?.account_holder ?? '');
    setSaveRecipient(Boolean(recipient?.id));
    setError(null);
    setEditing(true);
  }

  async function choose() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      const details = normalizeRecipient({ bank_name: bank, account_number: number, account_holder: holder });
      const selected = editingId || saveRecipient ? await repository.saveTransferRecipient(details, editingId) : details;
      onChange(selected);
      setOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Penerima belum dapat disimpan.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function archive() {
    if (!deleting || busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      await repository.archiveTransferRecipient(deleting.id);
      if (value?.id === deleting.id) onChange(null);
      setDeleting(null);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Penerima belum dihapus. Coba lagi.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const filtered = recipients.filter((recipient) => `${recipient.bank_name} ${recipient.account_number} ${recipient.account_holder}`.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <View style={{ gap: spacing.sm }}>
      <FieldLabel>Penerima transfer</FieldLabel>
      <FieldSurface>
        <PressableScale accessibilityRole="button" accessibilityLabel="Pilih penerima transfer"
          onPress={() => { setOpen(true); setEditing(false); setDeleting(null); setSearch(''); void load(); }}
          style={{ minHeight: 68, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <MaterialCommunityIcons name="account-arrow-right-outline" size={24} color={colors.accent} />
          <View style={{ flex: 1, gap: spacing.xxs }}>
            <AppText variant="headline">{value?.account_holder ?? 'Pilih atau tambah penerima'}</AppText>
            {value ? <AppText variant="caption">{value.bank_name} / {value.account_number}</AppText> : null}
          </View>
          <MaterialCommunityIcons name="chevron-down" size={22} color={colors.secondaryLabel} />
        </PressableScale>
      </FieldSurface>
      {value && !value.id ? <AppButton title="Edit penerima ini" variant="ghost" onPress={() => { edit(value); setOpen(true); }} /> : null}

      <BottomSheet avoidKeyboard dismissible={!saving} visible={open} title={deleting ? 'Hapus penerima?' : editing ? (editingId ? 'Edit penerima' : 'Penerima baru') : 'Penerima transfer'} onClose={() => { if (!busy.current) setOpen(false); }}>
        {deleting ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="headline">{deleting.account_holder}</AppText>
            <AppText variant="caption">{deleting.bank_name} / {maskAccountNumber(deleting.account_number)}</AppText>
            <AppText variant="body">Penerima dihapus dari daftar. Detail transfer lama tetap tersimpan di riwayat.</AppText>
            {error ? <AppText accessibilityRole="alert" variant="caption" style={{ color: colors.expense }}>{error}</AppText> : null}
            <AppButton title="Hapus penerima" variant="destructive" loading={saving} onPress={archive} />
            <AppButton title="Batal" variant="ghost" disabled={saving} onPress={() => { setDeleting(null); setError(null); }} />
          </View>
        ) : editing ? (
          <View style={{ gap: spacing.md }}>
            <ChoiceChips items={BANKS} value={bank} onChange={setBank} />
            <FormField label="Bank tujuan" value={bank} onChangeText={setBank} placeholder="Nama bank" maxLength={80} autoCapitalize="characters" editable={!saving} />
            <FormField label="Nomor rekening" value={number} onChangeText={setNumber} keyboardType="number-pad" maxLength={48} editable={!saving} />
            <FormField label="Atas nama" value={holder} onChangeText={setHolder} autoCapitalize="words" maxLength={120} editable={!saving} />
            <AppText variant="caption">Data penerima diisi manual, belum diverifikasi bank.</AppText>
            {!editingId ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <AppText variant="subhead" style={{ flex: 1 }}>Simpan ke daftar penerima</AppText>
                <Switch accessibilityLabel="Simpan ke daftar penerima" value={saveRecipient} onValueChange={setSaveRecipient} disabled={saving} trackColor={{ true: colors.accent }} />
              </View>
            ) : null}
            {error ? <AppText accessibilityRole="alert" variant="caption" style={{ color: colors.expense }}>{error}</AppText> : null}
            <AppButton title={editingId || saveRecipient ? 'Simpan dan pilih' : 'Gunakan penerima'} onPress={choose} loading={saving} disabled={!bank.trim() || !number.trim() || !holder.trim()} />
            <AppButton title="Kembali ke daftar" variant="ghost" disabled={saving} onPress={() => { setEditing(false); void load(); }} />
          </View>
        ) : (
          <View style={{ gap: spacing.md }}>
            <FormField label="Cari penerima" value={search} onChangeText={setSearch} placeholder="Nama, bank, atau nomor rekening" />
            <AppButton title="Tambah penerima" onPress={() => edit()} />
            {loading ? <AppText variant="caption">Memuat penerima...</AppText> : loadError ? <DataLoadError onRetry={load} /> : (
              <View style={{ gap: spacing.xs }}>
                {filtered.map((recipient) => (
                  <View key={recipient.id} style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: colors.borderSubtle }}>
                    <PressableScale accessibilityRole="button" accessibilityLabel={`Pilih ${recipient.account_holder}, ${recipient.bank_name}, ${maskAccountNumber(recipient.account_number)}`}
                      containerStyle={{ flex: 1 }} onPress={() => { onChange(recipient); setOpen(false); }} style={{ minHeight: 64, paddingVertical: spacing.sm, gap: spacing.xxs }}>
                      <AppText variant="headline">{recipient.account_holder}</AppText>
                      <AppText variant="caption">{recipient.bank_name} / {maskAccountNumber(recipient.account_number)}</AppText>
                    </PressableScale>
                    <PressableScale accessibilityRole="button" accessibilityLabel={`Edit ${recipient.account_holder}`} onPress={() => edit(recipient)} style={{ width: 44, height: 44, justifyContent: 'center', alignItems: 'center' }}>
                      <MaterialCommunityIcons name="pencil-outline" size={20} color={colors.accent} />
                    </PressableScale>
                    <PressableScale accessibilityRole="button" accessibilityLabel={`Hapus ${recipient.account_holder}`} onPress={() => { setDeleting(recipient); setError(null); }} style={{ width: 44, height: 44, justifyContent: 'center', alignItems: 'center' }}>
                      <MaterialCommunityIcons name="delete-outline" size={20} color={colors.expense} />
                    </PressableScale>
                  </View>
                ))}
                {!filtered.length ? <AppText variant="caption">{search.trim() ? 'Penerima tidak ditemukan.' : 'Belum ada penerima tersimpan.'}</AppText> : null}
              </View>
            )}
          </View>
        )}
      </BottomSheet>
    </View>
  );
}
