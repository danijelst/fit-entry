import { Pressable, View } from 'react-native';
import { STEEL } from './theme';
import { Text } from './Text';

export interface Plate { label: string; done: boolean }

/** Each plate is an exercise. Finished ones turn white, the current one has a thick rim. */
export function Barbell({ plates, current, onSelect, height = 90 }: {
  plates: Plate[]; current?: number; onSelect?: (index: number) => void; height?: number;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: height + 2 }}>
      <View style={{ flex: 1.4, height: 11, backgroundColor: STEEL }} />
      <View style={{ width: 11, height: 32, borderRadius: 3, backgroundColor: STEEL }} />
      {plates.map((plate, i) => {
        const active = i === current;
        return (
          <Pressable
            key={i}
            onPress={onSelect && (() => onSelect(i))}
            disabled={!onSelect}
            hitSlop={{ top: 8, bottom: 8 }}
            accessible={!!onSelect}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Übung ${i + 1} von ${plates.length}, ${plate.label}`}
            style={{
              flexBasis: 36, flexShrink: 1, minWidth: 0, marginLeft: 3, height: Math.max(44, height - i * 6),
              borderRadius: 5, alignItems: 'center', justifyContent: 'center',
              borderWidth: active ? 4 : 2,
              borderColor: plate.done || active ? '#ffffff' : 'rgba(255,255,255,0.6)',
              backgroundColor: plate.done ? '#ffffff' : active ? 'rgba(255,255,255,0.22)' : 'transparent',
            }}>
            {active && plate.done && (
              <View style={{ position: 'absolute', bottom: 6, width: 12, height: 3, borderRadius: 2, backgroundColor: '#17181c' }} />
            )}
            <Text size={19} weight="display" maxFontSizeMultiplier={1.2} color={plate.done ? '#17181c' : '#ffffff'}>{i + 1}</Text>
          </Pressable>
        );
      })}
      <View style={{ flex: 1, marginLeft: 3, height: 11, backgroundColor: STEEL }} />
    </View>
  );
}
