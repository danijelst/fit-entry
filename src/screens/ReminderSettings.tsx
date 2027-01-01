import { useEffect, useState } from 'react';
import { Linking, Pressable, Switch, View } from 'react-native';
import { describeReminder, followDays, formatTime, readReminder, type Reminder, toggleDay, WEEKDAYS } from '../domain/reminder';
import { DEVICE } from '../native/device';
import { mayNotify } from '../native/trainingReminder';
import { TimeButton } from '../native/TimeButton';
import { useApp } from '../ui/app';
import { Button } from '../ui/controls';
import { Text } from '../ui/Text';
import { usePalette } from '../ui/theme';

export function ReminderSettings() {
  const { repo, changed, toast } = useApp();
  const p = usePalette();
  const stored = readReminder(repo.setting('reminder'));
  const reminder = followDays(stored, repo.days());
  const follows = reminder !== stored;
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    void mayNotify(false).then(setAllowed);
  }, []);

  // The app schedules the alarms whenever the reminder or the units change.
  const save = (r: Partial<Reminder>) => {
    repo.setSetting('reminder', JSON.stringify({ ...stored, ...r }));
    changed();
  };
  const toggle = async (on: boolean) => {
    if (on) {
      const may = await mayNotify(true);
      setAllowed(may);
      if (!may) return toast('Erlaube zuerst Benachrichtigungen für Fit Entry.');
    }
    save({ on });
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text size={18} weight="semibold">Trainingserinnerung</Text>
          <Text size={15} color={p.soft}>{reminder.on ? describeReminder(reminder) : 'An festen Tagen zu deiner Uhrzeit'}</Text>
        </View>
        <Switch
          accessibilityLabel="Trainingserinnerung" value={reminder.on} onValueChange={(on) => void toggle(on)}
          trackColor={{ true: p.A, false: p.line }} thumbColor="#ffffff"
        />
      </View>
      {!allowed && (
        <View style={{ gap: 8 }}>
          <Text weight="semibold" color={p.markA}>Benachrichtigungen sind für Fit Entry ausgeschaltet.</Text>
          <Button label={`${DEVICE}-Einstellungen öffnen`} onPress={() => void Linking.openSettings()} />
        </View>
      )}
      {reminder.on && (
        <>
          {follows ? (
            <Text size={15} color={p.soft}>Die Wochentage stammen von deinen Einheiten. Du änderst sie unter „Plan“ mit „Einheiten ändern“.</Text>
          ) : <View style={{ flexDirection: 'row', gap: 6 }}>
            {WEEKDAYS.map((name, i) => {
              const on = reminder.days.includes(i + 1);
              // The last day stays. Without any day the switch above is the way to go.
              const last = on && reminder.days.length === 1;
              return (
                <Pressable
                  key={name} onPress={() => save(toggleDay(reminder, i + 1))} disabled={last}
                  accessibilityRole="checkbox" accessibilityLabel={name} accessibilityState={{ checked: on, disabled: last }}
                  style={{ flex: 1, minHeight: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? p.A : p.field }}>
                  <Text weight="semibold" color={on ? '#ffffff' : p.text}>{name.slice(0, 2)}</Text>
                </Pressable>
              );
            })}
          </View>}
          <TimeButton hour={reminder.hour} minute={reminder.minute} label={`Uhrzeit: ${formatTime(reminder)}`} onPick={(hour, minute) => save({ hour, minute })} />
        </>
      )}
    </View>
  );
}
