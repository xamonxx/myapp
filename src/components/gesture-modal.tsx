import { Modal, type ModalProps, type StyleProp, type ViewStyle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

// Android mounts each Modal in its own window, outside the app's gesture root.
// Keep the root inside the window for buttons, scrolling and sheet gestures.
export function GestureModal({ children, rootStyle, ...props }: ModalProps & { rootStyle?: StyleProp<ViewStyle> }) {
  return (
    <Modal {...props}>
      <GestureHandlerRootView style={[{ flex: 1 }, rootStyle]}>
        {children}
      </GestureHandlerRootView>
    </Modal>
  );
}
