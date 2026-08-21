import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { ChoiceChips } from '@/components/choice-chips';
import { FormField } from '@/components/form-field';
import { MoneyInput } from '@/components/money-input';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, spacing } from '@/theme';
import { digitsOnly, parseMoney } from '@/utils/currency';

export default function AddDebtScreen() {
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const [type, setType] = useState<'DEBT' | 'RECEIVABLE'>('DEBT');
  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  async function save() {
    setSaving(true);
    try { await repository.addDebt({ personName, type, amount: parseMoney(amount), dueDate, note }); refresh(); router.back(); }
    catch (error) { Alert.alert('Catatan belum disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.'); }
    finally { setSaving(false); }
  }
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.lg }}><ChoiceChips items={[{ value: 'DEBT', label: 'Saya berutang' }, { value: 'RECEIVABLE', label: 'Piutang saya' }]} value={type} onChange={setType} /><FormField autoFocus label={type === 'DEBT' ? 'Berutang kepada' : 'Piutang dari'} value={personName} onChangeText={setPersonName} placeholder="Nama orang" autoCapitalize="words" /><View style={{ gap: spacing.sm }}><AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Nominal awal</AppText><MoneyInput value={amount} onChangeText={(value) => setAmount(digitsOnly(value))} /></View><FormField label="Jatuh tempo opsional" value={dueDate} onChangeText={setDueDate} placeholder="YYYY-MM-DD" autoCapitalize="none" /><FormField label="Catatan opsional" value={note} onChangeText={setNote} placeholder="Konteks kesepakatan" /><AppButton title="Simpan catatan" loading={saving} disabled={!personName.trim() || parseMoney(amount) <= 0} onPress={save} /></ScrollView></KeyboardAvoidingView>;
}
