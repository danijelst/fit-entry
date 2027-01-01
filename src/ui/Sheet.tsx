import { type ComponentRef, createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { panel } from '../domain/layout';
import { IconButton } from './controls';
import { Icon } from './Icon';
import { useLayout } from './layout';
import { Title } from './Text';
import { usePalette } from './theme';

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

const ToTop = createContext(() => {});
/** Scrolls the sheet around it back to its start, for content with several steps. */
export const useSheetTop = () => useContext(ToTop);

const Inner = createContext(0);
/** Width of what a sheet shows. */
export const useSheetWidth = () => useContext(Inner);

/** Covers the whole app and slides up from the bottom. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { left, right } = panel(layout);
  const inner = layout.width - left - right - 40;
  const reduce = useReduceMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(offset, { toValue: 0, duration: reduce ? 0 : 220, useNativeDriver: true }).start();
  }, [offset, reduce]);

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable importantForAccessibility="no" accessible={false} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
        <Animated.View
          style={{
            marginLeft: left, marginRight: right, maxHeight: layout.height - insets.top - 24, backgroundColor: p.bg, borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden',
            transform: [{ translateY: offset.interpolate({ inputRange: [0, 1], outputRange: [0, 480] }) }],
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 20, paddingRight: 8, paddingTop: 12, paddingBottom: 4 }}>
            <Title size={30} style={{ flex: 1, paddingTop: 6 }}>{title}</Title>
            <IconButton label="Schließen" onPress={onClose}><Icon name="close" color={p.soft} /></IconButton>
          </View>
          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}>
            <ToTop.Provider value={() => scroll.current?.scrollTo({ y: 0, animated: false })}><Inner.Provider value={inner}>{children}</Inner.Provider></ToTop.Provider>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}
