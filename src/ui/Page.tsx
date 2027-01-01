import type { ReactNode } from 'react';
import { ScrollView, type ScrollViewProps, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { gutter } from '../domain/layout';
import { useLayout } from './layout';
import { usePalette } from './theme';

/** A scrolling screen. With `aside`, a wide window shows both parts next to each other. */
export function Page({ header, children, aside, ...scroll }: ScrollViewProps & { header: ReactNode; aside?: ReactNode }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { content, side, columns } = useLayout();
  const two = aside ? columns : null;
  const space = two ? 20 : gutter(content);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: p.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 20, paddingLeft: side.left, paddingRight: side.right }} {...scroll}>
      <View style={{ paddingHorizontal: space }}>{header}</View>
      {two ? (
        <View style={{ flexDirection: 'row' }}>
          <View style={{ width: two[0], paddingHorizontal: 20 }}>{children}</View>
          <View style={{ width: two[1], paddingHorizontal: 20 }}>{aside}</View>
        </View>
      ) : <View style={{ paddingHorizontal: space }}>{children}{aside}</View>}
    </ScrollView>
  );
}
