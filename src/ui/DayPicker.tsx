import { Pressable, View } from 'react-native';
import type { Day, TrainingDay } from '../domain/types';
import { Text } from './Text';
import { dayColor, usePalette } from './theme';

/** The units by name. Wraps when they do not fit next to each other. */
export function DayPicker({ days, value, onChange }: { days: TrainingDay[]; value: Day; onChange: (day: Day) => void }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {days.map(({ key, name }) => {
        const on = key === value;
        return (
          <Pressable
            key={key} onPress={() => onChange(key)} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={{ flexGrow: 1, minHeight: 48, minWidth: 72, paddingHorizontal: 12, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? dayColor(p, key) : p.field }}>
            <Text size={20} weight="display" color={on ? '#ffffff' : p.text}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
