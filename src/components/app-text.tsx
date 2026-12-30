import { Text, type TextProps } from 'react-native';

import { textTone, type, useResolvedTheme } from '@/theme';

export function AppText({ variant = 'body', style, ...props }: TextProps & { variant?: keyof typeof type }) {
  const { palette } = useResolvedTheme();
  const tone = textTone[variant];
  const color = tone === 'primary' ? palette.textPrimary : tone === 'secondary' ? palette.textSecondary : palette.textTertiary;
  return <Text style={[type[variant], { color }, style]} {...props} />;
}
