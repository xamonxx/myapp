import { Image, type ImageSource } from 'expo-image';
import { View } from 'react-native';

import type { AccountType } from '@/database/types';
import { radius, useResolvedTheme } from '@/theme';
import { accountIcons } from '@/theme/icons';
import { AppIcon } from './app-icon';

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

function brandKeyFor(name: string) {
  const normalized = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (normalized.includes('shopeepay')) return 'shopeepay';
  if (normalized.includes('gopay')) return 'gopay';
  if (normalized.includes('dana')) return 'dana';
  if (normalized.includes('bca')) return 'bca';
  if (normalized.includes('mandiri') || normalized.includes('livin')) return 'livinmandiri';
  return normalized;
}

export function AccountIcon({ name, type, size = 38 }: { name: string; type: AccountType; size?: number }) {
  const { palette } = useResolvedTheme();
  const iconDim = Math.round(size * 0.48);
  const brandKey = brandKeyFor(name);
  const brand = brandAssets[brandKey];
  const pad = brand && brandKey !== 'dana' ? Math.max(4, Math.round(size * 0.12)) : 0;
  // Dimensi numerik eksplisit agar expo-image tidak pernah kolaps ke 0x0 di flex web.
  const logoDim = Math.max(16, size - pad * 2 - 2);
  const danaInner = Math.max(16, size - Math.max(6, Math.round(size * 0.18)));

  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: brand ? brandBackgrounds[brandKey] ?? '#FFFFFF' : palette.accentSoft,
        borderWidth: 1,
        borderColor: brandKey === 'dana' ? 'rgba(255,255,255,0.18)' : palette.borderSubtle,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {brand ? (
        brandKey === 'dana' ? (
          <View style={{ width: danaInner, height: danaInner, borderRadius: danaInner / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            <Image
              source={brand}
              contentFit="cover"
              accessible={false}
              style={{ width: danaInner, height: danaInner }}
            />
          </View>
        ) : (
          <Image
            source={brand}
            contentFit="contain"
            accessible={false}
            style={{ width: logoDim, height: logoDim }}
          />
        )
      ) : (
        <AppIcon name={iconFor(name, type)} size={iconDim} color={palette.accentPrimary} />
      )}
    </View>
  );
}
