import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import { Button } from '../ui/controls';

/** Opens the clock of the phone. */
export function TimeButton({ hour, minute, label, onPick }: { hour: number; minute: number; label: string; onPick: (hour: number, minute: number) => void }) {
  const open = () => {
    if (Platform.OS !== 'android') return;
    DateTimePickerAndroid.open({
      mode: 'time', is24Hour: true, value: new Date(2026, 0, 1, hour, minute),
      onChange: (event, date) => {
        if (event.type === 'set' && date) onPick(date.getHours(), date.getMinutes());
      },
    });
  };
  return <Button label={label} hint="Öffnet die Uhr" onPress={open} />;
}
