import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { SectionHeading } from '@/components/section-heading';
import { useRepository } from '@/database/use-repository';
import { hasPin, removePin } from '@/security/pin-service';
import { pickAndRestoreBackup, shareBackup } from '@/services/backup-service';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing } from '@/theme';

function SettingRow({ icon, title, subtitle, onPress, destructive = false }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string; subtitle: string; onPress: () => void; destructive?: boolean }) {
  return <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, opacity: pressed ? 0.65 : 1 })}><View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: destructive ? colors.dangerSoft : colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}><MaterialCommunityIcons name={icon} size={21} color={destructive ? colors.expense : colors.accent} /></View><View style={{ flex: 1, gap: 2 }}><AppText variant="headline" style={{ color: destructive ? colors.expense : colors.label }}>{title}</AppText><AppText variant="caption">{subtitle}</AppText></View><MaterialCommunityIcons name="chevron-right" size={22} color={colors.secondaryLabel} /></Pressable>;
}

export default function SettingsScreen() {
  const repository = useRepository();
  const refresh = useAppStore((state) => state.refresh);
  const setLocked = useAppStore((state) => state.setLocked);
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const toggleAmounts = useAppStore((state) => state.toggleAmounts);
  const [pinEnabled, setPinEnabled] = useState(false);
  useFocusEffect(useCallback(() => { hasPin().then(setPinEnabled); }, []));
  async function restore() {
    Alert.alert('Ganti seluruh data?', 'Restore akan mengganti data Arus saat ini. Backup dulu bila perlu.', [{ text: 'Batal', style: 'cancel' }, { text: 'Pilih backup', style: 'destructive', onPress: async () => {
      try { if (await pickAndRestoreBackup(repository)) { refresh(); Alert.alert('Restore selesai', 'Semua data historis sudah tersedia.'); } } catch (error) { Alert.alert('Restore gagal', error instanceof Error ? error.message : 'File tidak dapat dipulihkan.'); }
    } }]);
  }
  async function togglePin(value: boolean) {
    if (value) { router.push('/pin-setup'); return; }
    Alert.alert('Matikan PIN?', 'Aplikasi tidak lagi meminta PIN saat dibuka.', [{ text: 'Batal', style: 'cancel' }, { text: 'Matikan', style: 'destructive', onPress: async () => { await removePin(); setPinEnabled(false); setLocked(false); } }]);
  }
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.lg }}>
      <View style={{ gap: spacing.sm }}><SectionHeading title="Data" /><Card>
        <SettingRow icon="database-export-outline" title="Export backup" subtitle="Buat JSON lengkap lalu simpan lewat Share Sheet." onPress={async () => { try { await shareBackup(repository); } catch (error) { Alert.alert('Backup gagal', error instanceof Error ? error.message : 'Tidak dapat membuat backup.'); } }} />
        <View style={{ height: 1, backgroundColor: colors.separator, marginLeft: 56 }} />
        <SettingRow icon="database-import-outline" title="Restore backup" subtitle="Validasi file sebelum mengganti data lokal." onPress={restore} destructive />
      </Card></View>
      <View style={{ gap: spacing.sm }}><SectionHeading title="Privasi & keamanan" /><Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
          <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}><MaterialCommunityIcons name="eye-off-outline" size={21} color={colors.accent} /></View>
          <View style={{ flex: 1, gap: 2 }}><AppText variant="headline">Sembunyikan nominal</AppText><AppText variant="caption">Samarkan angka keuangan di semua ringkasan.</AppText></View>
          <Switch value={hideAmounts} onValueChange={(value) => { toggleAmounts(); void repository.setSetting('hide_amounts', String(value)); }} trackColor={{ true: colors.accent }} />
        </View>
        <View style={{ height: 1, backgroundColor: colors.separator, marginLeft: 56 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
          <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}><MaterialCommunityIcons name="lock-outline" size={21} color={colors.accent} /></View>
          <View style={{ flex: 1, gap: 2 }}><AppText variant="headline">Kunci PIN lokal</AppText><AppText variant="caption">Disimpan terenkripsi di Keychain/Keystore.</AppText></View>
          <Switch value={pinEnabled} onValueChange={togglePin} trackColor={{ true: colors.accent }} />
        </View>
      </Card></View>
      <View style={{ gap: spacing.sm }}><SectionHeading title="Tentang Arus" /><Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}><View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.incomeSoft, alignItems: 'center', justifyContent: 'center' }}><MaterialCommunityIcons name="airplane" size={21} color={colors.income} /></View><View style={{ flex: 1, gap: 2 }}><AppText variant="headline">Offline sepenuhnya</AppText><AppText variant="caption">Tanpa akun, server, analytics, atau sinkronisasi tersembunyi.</AppText></View></View>
      </Card></View>
      <Pressable onPress={() => { setLocked(true); router.replace('/unlock'); }} disabled={!pinEnabled}><AppText variant="subhead" style={{ textAlign: 'center', color: pinEnabled ? colors.accent : colors.secondaryLabel }}>Kunci aplikasi sekarang</AppText></Pressable>
      <AppText variant="caption" style={{ textAlign: 'center' }}>Arus 1.0 · Data milikmu, tetap di perangkatmu.</AppText>
    </ScrollView>
  );
}
