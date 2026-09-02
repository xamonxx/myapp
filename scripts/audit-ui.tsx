import { useState } from 'react';
import { AppRegistry, ScrollView, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, useFonts } from '@expo-google-fonts/geist';
import { AppButton } from '../src/components/app-button';
import { AppText } from '../src/components/app-text';
import { BottomSheet } from '../src/components/bottom-sheet';
import { FeedbackHost } from '../src/components/feedback-host';
import { TransactionDetail } from '../src/components/transaction-detail';
import { showConfirm, showToast } from '../src/stores/feedback-store';
import { colors } from '../src/theme';

// Dedicated Metro entry for visual QA. No database or app routes are imported.
function AuditUI() {
  const [sheet, setSheet] = useState(false);
  const [fonts] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  const toast = () => showToast('Transfer dari BCA ke BRI atas nama Budi Santoso telah dicatat, termasuk biaya admin. Data penerima tersimpan untuk transaksi berikutnya.');
  const dialog = () => showConfirm({ title: 'Ganti seluruh data?', message: 'Restore mengganti seluruh data Arus di perangkat ini dan tidak bisa dibatalkan. Buat backup dulu bila perlu. '.repeat(8), confirmText: 'Pilih file backup untuk dipulihkan', onConfirm: toast });
  if (!fonts) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider>
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 180, gap: 16, backgroundColor: colors.canvas, flexGrow: 1 }}>
      <AppText variant="title">Arus</AppText>
      <View style={{ width: '100%', maxWidth: 560, gap: 12, alignSelf: 'center' }}>
        <AppButton title="Transfer dicatat" onPress={toast} />
        <AppButton title="Restore backup" onPress={dialog} />
        <AppButton title="Detail transfer" onPress={() => setSheet(true)} />
      </View>
    </ScrollView>
    <BottomSheet visible={sheet} title="Detail transaksi" onClose={() => setSheet(false)}>
      <TransactionDetail title="Transfer ke Budi Santoso" item={{ id: 'qa-only', type: 'EXPENSE', transaction_kind: 'EXTERNAL_TRANSFER', amount: 102500, date: '2026-08-29', created_at: '2026-08-29T09:00:00Z', note: null, account_name: 'BCA', account_balance_after: 897500, category_name: 'Tagihan', transfer_source_name: 'BCA', transfer_bank_name: 'BRI', transfer_account_holder: 'Budi Santoso dengan nama penerima panjang', transfer_account_number: '001234567890123456789012345678901234', transfer_amount: 100000, transfer_fee: 2500 }} />
      <AppButton title="Transfer dicatat" onPress={toast} />
      <AppButton title="Restore backup" onPress={dialog} />
    </BottomSheet>
    <FeedbackHost />
  </SafeAreaProvider></GestureHandlerRootView>;
}

if (__DEV__) {
  AppRegistry.registerComponent('ArusUIAudit', () => AuditUI);
  AppRegistry.runApplication('ArusUIAudit', { rootTag: document.getElementById('root') });
}
