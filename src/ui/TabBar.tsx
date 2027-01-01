import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Edge } from '../domain/layout';
import type { Day } from '../domain/types';
import { useLayout } from './layout';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { dayColor, markColor, usePalette } from './theme';

const TABS = [
  { id: 'training', label: 'Training' }, { id: 'history', label: 'Verlauf' },
  { id: 'plan', label: 'Plan' }, { id: 'health', label: 'Gesundheit' },
] as const satisfies { id: IconName; label: string }[];
export type Tab = (typeof TABS)[number]['id'];

export function TabBar({ tab, day, onTab }: { tab: Tab; day: Day; onTab: (t: Tab) => void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { rail } = useLayout();
  const tabs = TABS.map((t) => {
    const on = t.id === tab;
    const color = on ? (t.id === 'health' ? p.markB : markColor(p, day)) : p.soft;
    return (
      <Pressable
        key={t.id} onPress={() => onTab(t.id)} accessibilityRole="tab" accessibilityState={{ selected: on }}
        style={{ ...(rail ? { flexShrink: 1, height: 68 } : { flex: 1 }), minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
        <Icon name={t.id} color={color} />
        <Text size={13} weight={on ? 'semibold' : 'medium'} color={color} maxFontSizeMultiplier={rail ? 1.1 : 1.3} numberOfLines={1}>{t.label}</Text>
      </Pressable>
    );
  });
  if (rail) return <Rail edge={rail.edge} top={tab === 'training' ? dayColor(p, day) : undefined}>{tabs}</Rail>;
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: p.line, backgroundColor: p.bg, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 6), paddingLeft: insets.left, paddingRight: insets.right }}>
      {tabs}
    </View>
  );
}

/** The bar at the side. On iPhone Duo its upper part belongs to the camera and the status bar, so the tabs stand at the bottom. */
export function Rail({ edge, top, children }: { edge: Edge; top?: string; children?: ReactNode }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { rail, system } = useLayout();
  return (
    <View style={{ width: rail?.width, backgroundColor: p.bg }}>
      {/* Elsewhere the status bar lies above this bar, on the colour of the screen's header. */}
      {!system && <View style={{ height: insets.top, backgroundColor: top }} />}
      <View accessibilityRole="tablist" style={{ flex: 1, justifyContent: system ? 'flex-end' : 'flex-start', paddingTop: 8, paddingBottom: Math.max(insets.bottom, 8), [edge === 'left' ? 'borderRightWidth' : 'borderLeftWidth']: 1, borderColor: p.line }}>
        {children}
      </View>
    </View>
  );
}
