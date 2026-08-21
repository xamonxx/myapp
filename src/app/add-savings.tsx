import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { FormField } from '@/components/form-field';
import { MoneyInput } from '@/components/money-input';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { colors, spacing } from '@/theme';
import { digitsOnly, parseMoney } from '@/utils/currency';

export default function AddSavingsScreen() {
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  async function save() {
    setSaving(true);
    try { await repository.addSavingsGoal({ name, targetAmount: parseMoney(amount), deadline, note }); refresh(); router.back(); }
    catch (error) { Alert.alert('Target belum disimpan', error instanceof Error ? error.message : 'Periksa data lalu coba lagi.'); }
    finally { setSaving(false); }
  }
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.lg }}><FormField autoFocus label="Nama target" value={name} onChangeText={setName} placeholder="Dana Darurat" autoCapitalize="words" /><View style={{ gap: spacing.sm }}><AppText variant="caption" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Jumlah target</AppText><MoneyInput value={amount} onChangeText={(value) => setAmount(digitsOnly(value))} /></View><FormField label="Tenggat opsional" value={deadline} onChangeText={setDeadline} placeholder="YYYY-MM-DD" autoCapitalize="none" /><FormField label="Catatan opsional" value={note} onChangeText={setNote} placeholder="Mengapa target ini penting?" /><AppButton title="Buat target" loading={saving} disabled={!name.trim() || parseMoney(amount) <= 0} onPress={save} /></ScrollView></KeyboardAvoidingView>;
}
