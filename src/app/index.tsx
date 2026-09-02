import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { colors } from '@/theme';

export default function IndexRoute() {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}><AppText variant="subhead" style={{ color: colors.secondaryLabel }}>Menyiapkan Arus…</AppText></View>;
}
