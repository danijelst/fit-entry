import DateTimePicker from '@react-native-community/datetimepicker';
import { View } from 'react-native';
import { Text } from '../ui/Text';
import { usePalette } from '../ui/theme';

/** On iOS the clock is not a dialog but a field that opens its own wheel. */
export function TimeButton({ hour, minute, onPick }: { hour: number; minute: number; label: string; onPick: (hour: number, minute: number) => void }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, borderRadius: 8, paddingHorizontal: 14, backgroundColor: p.field }}>
      <Text size={17} weight="semibold">Uhrzeit</Text>
      <DateTimePicker
        mode="time" display="compact" locale="de-DE" accentColor={p.markA} accessibilityLabel="Uhrzeit" value={new Date(2026, 0, 1, hour, minute)}
        onChange={(_, date) => date && onPick(date.getHours(), date.getMinutes())}
      />
    </View>
  );
}
