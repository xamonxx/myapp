import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AppText } from '@/components/app-text';
import { verifyPin } from '@/security/pin-service';
import { useAppStore } from '@/stores/app-store';
import { colors, radius, spacing, type } from '@/theme';
import { digitsOnly } from '@/utils/currency';

export default function UnlockScreen() {
  const setLocked = useAppStore((state) => state.setLocked);
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  async function unlock() {
    setLoading(true);
    if (await verifyPin(pin)) {
      setLocked(false);
      router.replace('/(tabs)/dashboard');
    } else Alert.alert('PIN salah', 'Periksa PIN lalu coba lagi.');
    setLoading(false);
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.darkSurface, padding: spacing.lg, justifyContent: 'center' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ gap: spacing.xl }}>
        <View style={{ alignItems: 'center', gap: spacing.md }}>
          <MaterialCommunityIcons name="lock-outline" size={40} color={colors.darkLabel} />
          <AppText variant="title" style={{ color: colors.darkLabel }}>Arus terkunci</AppText>
          <AppText variant="subhead" style={{ color: '#BDD0C8', textAlign: 'center' }}>Masukkan PIN lokal untuk melihat data keuangan.</AppText>
        </View>
        <TextInput autoFocus accessibilityLabel="PIN" keyboardType="number-pad" secureTextEntry maxLength={6} value={pin} onChangeText={(value) => setPin(digitsOnly(value).slice(0, 6))} onSubmitEditing={unlock} style={[type.title, { color: colors.darkLabel, textAlign: 'center', letterSpacing: 10, minHeight: 62, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: '#214A3E' }]} />
        <AppButton title="Buka Arus" variant="secondary" loading={loading} disabled={pin.length < 4} onPress={unlock} />
      </View>
    </KeyboardAvoidingView>
  );
}
