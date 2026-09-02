import { BlurTargetView } from 'expo-blur';
import { useIsFocused } from '@react-navigation/native';
import { createContext, useContext, useRef, type PropsWithChildren, type RefObject } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Di Android, BlurView hanya bisa memburamkan sesuatu bila diberi `blurTarget`
 * — sebuah view yang menandai isi mana yang akan ditangkap. Tanpa itu expo-blur
 * diam-diam jatuh ke metode "none" dan yang tampil hanya warna semi transparan.
 *
 * Provider ini membungkus isi tab lalu membagikan ref-nya, sehingga tab bar dan
 * tombol melayang bisa benar-benar buram di atas konten yang bergulir.
 * Di iOS dan web `BlurTargetView` hanyalah View biasa, jadi aman dipakai lintas
 * platform.
 */
const BlurTargetContext = createContext<RefObject<View | null> | null>(null);

export function useBlurTarget() {
  return useContext(BlurTargetContext);
}

export function BlurTargetProvider({ children }: PropsWithChildren) {
  const target = useRef<View | null>(null);

  return (
    <BlurTargetContext.Provider value={target}>
      {children}
    </BlurTargetContext.Provider>
  );
}

/**
 * Hanya scene aktif yang menjadi sumber blur. Tab bar sengaja berada di luar
 * target agar tidak mencoba memburamkan dirinya sendiri.
 */
export function BlurTargetSurface({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const target = useBlurTarget();
  const focused = useIsFocused();

  if (!target) return <View style={style}>{children}</View>;
  return <BlurTargetView ref={focused ? target : undefined} style={style}>{children}</BlurTargetView>;
}
