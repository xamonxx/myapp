import { View, type ViewProps } from 'react-native';

import { useShadcnTokens } from './tokens';

export function Separator({
  orientation = 'horizontal',
  style,
  ...props
}: ViewProps & { orientation?: 'horizontal' | 'vertical' }) {
  const tokens = useShadcnTokens();
  return (
    <View
      accessibilityRole="none"
      style={[
        orientation === 'horizontal'
          ? { height: 1, width: '100%', backgroundColor: tokens.border }
          : { width: 1, alignSelf: 'stretch', backgroundColor: tokens.border },
        style,
      ]}
      {...props}
    />
  );
}
