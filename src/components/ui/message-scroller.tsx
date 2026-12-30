import { forwardRef, useCallback, useRef, useState, type ReactNode } from 'react';
import {
  Platform,
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Button } from './button';
import { useShadcnTokens } from './tokens';

export type MessageScrollerProps = ScrollViewProps & {
  scrollVersion: string;
  hasMessages: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Kontainer scroll percakapan gaya `ui.shadcn.com/docs/components/base/message-scroller`.
 * Otomatis menggulir ke bawah pada pesan baru & menampilkan tombol melayang saat user scroll ke atas.
 */
export const MessageScroller = forwardRef<ScrollView, MessageScrollerProps>(function MessageScroller(
  { scrollVersion, hasMessages, containerStyle, contentContainerStyle, onScroll, onContentSizeChange, children, ...props },
  forwardedRef,
) {
  const internalRef = useRef<ScrollView | null>(null);
  const lastScrolledVersionRef = useRef('');
  const [showScrollButton, setShowScrollButton] = useState(false);

  const setRefs = useCallback(
    (instance: ScrollView | null) => {
      internalRef.current = instance;
      if (typeof forwardedRef === 'function') {
        forwardedRef(instance);
      } else if (forwardedRef) {
        forwardedRef.current = instance;
      }
    },
    [forwardedRef],
  );

  const scrollToBottom = useCallback((animated = true) => {
    internalRef.current?.scrollToEnd({ animated });
    setShowScrollButton(false);
  }, []);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      const distanceFromBottom = contentSize.height - (contentOffset.y + layoutMeasurement.height);
      setShowScrollButton(hasMessages && distanceFromBottom > 96);
      onScroll?.(event);
    },
    [hasMessages, onScroll],
  );

  const handleContentSizeChange = useCallback(
    (width: number, height: number) => {
      onContentSizeChange?.(width, height);
      if (lastScrolledVersionRef.current === scrollVersion) return;
      lastScrolledVersionRef.current = scrollVersion;
      scrollToBottom(hasMessages);
    },
    [hasMessages, onContentSizeChange, scrollToBottom, scrollVersion],
  );

  return (
    <View style={[{ flex: 1, position: 'relative' }, containerStyle]}>
      <ScrollView
        ref={setRefs}
        contentInsetAdjustmentBehavior="never"
        bounces={false}
        overScrollMode="never"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={64}
        onScroll={handleScroll}
        onContentSizeChange={handleContentSizeChange}
        contentContainerStyle={contentContainerStyle}
        {...props}
      >
        {children}
      </ScrollView>
      {showScrollButton ? <MessageScrollerButton onPress={() => scrollToBottom(true)} /> : null}
    </View>
  );
});

export function MessageScrollerButton({ onPress }: { onPress: () => void }) {
  const tokens = useShadcnTokens();
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        bottom: 12,
        left: 0,
        right: 0,
        alignItems: 'center',
      }}
    >
      <Button
        variant="outline"
        size="icon-sm"
        icon="arrow-down"
        rounded
        accessibilityLabel="Gulir ke pesan terbaru"
        onPress={onPress}
        style={{
          backgroundColor: tokens.popover,
          borderColor: tokens.input,
        }}
      />
    </View>
  );
}
