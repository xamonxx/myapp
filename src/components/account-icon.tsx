import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, type ImageSource } from 'expo-image';
import { View } from 'react-native';

import type { AccountType } from '@/database/types';
import { colors, radius } from '@/theme';
import { accountIcons } from '@/theme/icons';

function iconFor(name: string, type: AccountType) {
  const normalized = name.toLowerCase().replace(/\s/g, '');
  if (normalized === 'cash' || type === 'CASH') return accountIcons.CASH;
  if (normalized === 'dana' || normalized === 'gopay' || normalized === 'shopeepay' || type === 'EWALLET') return accountIcons.EWALLET;
  if (type === 'BANK') return accountIcons.BANK;
  return accountIcons.OTHER;
}

const brandAssets: Record<string, ImageSource> = {
  bca: require('../../assets/brands/bca-user.png'),
  dana: require('../../assets/brands/dana-user.jpg'),
  gopay: require('../../assets/brands/gopay.webp'),
  shopeepay: require('../../assets/brands/shopeepay.png'),
  livinmandiri: require('../../assets/brands/mandiri.png'),
  mandiri: require('../../assets/brands/mandiri.png'),
};

const brandBackgrounds: Record<string, string> = {
  bca: '#FFFFFF',
  dana: '#0A92E2',
};

/** Nama panggilan seperti "BCA Utama" tetap memakai identitas institusinya. */
function brandKeyFor(name: string) {
  const normalized = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (normalized.includes('shopeepay')) return 'shopeepay';
  if (normalized.includes('gopay')) return 'gopay';
  if (normalized.includes('dana')) return 'dana';
  if (normalized.includes('bca')) return 'bca';
  if (normalized.includes('mandiri') || normalized.includes('livin')) return 'livinmandiri';
  return normalized;
}

export function AccountIcon({ name, type, size = 42 }: { name: string; type: AccountType; size?: number }) {
  const iconSize = Math.round(size * 0.48);
  const brandKey = brandKeyFor(name);
  const brand = brandAssets[brandKey];
  const innerSize = size - Math.max(8, Math.round(size * 0.2));
  return (
    <View
      accessible={false}
      style={{ width: size, height: size, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: brand ? brandBackgrounds[brandKey] ?? '#FFFFFF' : colors.accentSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: brand && brandKey !== 'dana' ? Math.max(5, Math.round(size * 0.12)) : 0 }}
    >
      {brand
        ? brandKey === 'dana'
          ? (
            <View style={{ width: innerSize, height: innerSize, borderRadius: innerSize / 2, overflow: 'hidden' }}>
              <Image source={brand} contentFit="contain" accessible={false} style={{ width: '100%', height: '100%', transform: [{ scale: 1.38 }] }} />
            </View>
          )
          : <Image source={brand} contentFit="contain" accessible={false} style={{ width: '100%', height: '100%' }} />
        : <MaterialCommunityIcons name={iconFor(name, type)} size={iconSize} color={colors.accent} />}
    </View>
  );
}
