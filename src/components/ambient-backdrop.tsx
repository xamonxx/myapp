import { useColorScheme, View } from 'react-native';
import Svg, { Defs, Rect, RadialGradient, Stop } from 'react-native-svg';

/**
 * Iluminasi ambient, bukan bentuk. Sebelumnya latar memakai dua lingkaran
 * 220–250px yang bisa dikenali bentuknya dan bersaing dengan angka finansial.
 * Dua radial gradient beropasitas sangat rendah memberi kedalaman yang sama
 * tanpa pernah menarik perhatian.
 */
export function AmbientBackdrop() {
  const dark = useColorScheme() === 'dark';
  const teal = dark ? 0.16 : 0.12;
  const blue = dark ? 0.13 : 0.09;

  return (
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="ambientTeal" cx="88%" cy="4%" r="62%">
            <Stop offset="0" stopColor="#3BBE99" stopOpacity={teal} />
            <Stop offset="1" stopColor="#3BBE99" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="ambientBlue" cx="6%" cy="82%" r="58%">
            <Stop offset="0" stopColor="#3F7B96" stopOpacity={blue} />
            <Stop offset="1" stopColor="#3F7B96" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#ambientTeal)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#ambientBlue)" />
      </Svg>
    </View>
  );
}
