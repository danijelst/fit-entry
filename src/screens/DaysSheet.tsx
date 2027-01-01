import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { EVERY_DAY, MAX_DAY_NAME, MAX_DAYS, newDay, toggleWeekday } from '../domain/days';
import { describeWeekdays, WEEKDAYS } from '../domain/reminder';
import type { Day, TrainingDay } from '../domain/types';
import { useApp } from '../ui/app';
import { Button, Field } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { Text } from '../ui/Text';
import { dayColor, markColor, usePalette } from '../ui/theme';

/** Adds, names, orders and removes units. Nothing is stored before `onDone`. */
export function DaysSheet({ onDone }: { onDone: (days: TrainingDay[]) => void }) {
  const { repo } = useApp();
  const p = usePalette();
  const [days, setDays] = useState(() => repo.days());
  const [open, setOpen] = useState<Day | null>(null);

  const change = (key: Day, part: Partial<TrainingDay>) => setDays(days.map((d) => (d.key === key ? { ...d, ...part } : d)));
  const move = (from: number, to: number) => {
    const next = [...days];
    next.splice(to, 0, ...next.splice(from, 1));
    setDays(next);
  };
  const add = () => {
    const day = newDay(days, repo.usedDays());
    setDays([...days, day]);
    setOpen(day.key);
  };
  const names = days.map((d) => d.name.trim());
  const error = names.some((n) => !n) ? 'Jede Einheit braucht einen Namen.' : new Set(names).size < names.length ? 'Zwei Einheiten haben denselben Namen.' : '';

  return (
    <View style={{ gap: 14 }}>
      <Text color={p.soft}>Gib jeder Einheit so viele Wochentage, wie du möchtest. Mehrere Einheiten am selben Tag sind möglich. Einheiten ohne feste Tage wechseln sich in dieser Reihenfolge ab.</Text>
      <View>
        {days.map((d, i) => {
          const expanded = open === d.key;
          return (
            <View key={d.key} style={{ borderTopWidth: 1, borderColor: p.line }}>
              <Pressable
                onPress={() => setOpen(expanded ? null : d.key)} accessibilityRole="button" accessibilityLabel={`${d.name || 'Ohne Namen'} ändern`} accessibilityState={{ expanded }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 }}>
                <View style={{ width: 12, height: 28, borderRadius: 3, backgroundColor: dayColor(p, d.key) }} />
                <Text size={18} weight="semibold" style={{ flex: 1 }}>{d.name || 'Ohne Namen'}</Text>
                <Text size={15} color={p.soft}>{describeWeekdays(d.weekdays) || 'Ohne feste Tage'}</Text>
                <Icon name="down" size={20} color={p.soft} />
              </Pressable>
              {expanded && (
                <View style={{ gap: 12, paddingBottom: 16 }}>
                  <Field label="Name" value={d.name} onChangeText={(name) => change(d.key, { name })} maxLength={MAX_DAY_NAME} selectTextOnFocus />
                  <View style={{ gap: 4 }}>
                    <Text weight="medium">Wochentage</Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {WEEKDAYS.map((name, w) => {
                        const on = d.weekdays.includes(w + 1);
                        return (
                          <Pressable
                            key={name} onPress={() => change(d.key, { weekdays: toggleWeekday(d.weekdays, w + 1) })}
                            accessibilityRole="checkbox" accessibilityLabel={name} accessibilityState={{ checked: on }}
                            style={{ flex: 1, minHeight: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? dayColor(p, d.key) : p.field }}>
                            <Text weight="semibold" color={on ? '#ffffff' : p.text}>{name.slice(0, 2)}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <Button
                      kind="text" color={markColor(p, d.key)} label={d.weekdays.length === 7 ? 'Keine festen Tage' : 'Jeden Tag'}
                      onPress={() => change(d.key, { weekdays: d.weekdays.length === 7 ? [] : EVERY_DAY })}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Button label="Nach oben" disabled={i === 0} style={{ flex: 1 }} onPress={() => move(i, i - 1)} />
                    <Button label="Nach unten" disabled={i === days.length - 1} style={{ flex: 1 }} onPress={() => move(i, i + 1)} />
                  </View>
                  {days.length > 1 && <Button kind="text" color={markColor(p, d.key)} label={`${d.name || 'Einheit'} entfernen`} onPress={() => setDays(days.filter((x) => x.key !== d.key))} />}
                </View>
              )}
            </View>
          );
        })}
      </View>
      {days.length < MAX_DAYS && <Button label="Einheit hinzufügen" onPress={add} />}
      {!!error && <Text weight="semibold" color={p.markA} accessibilityLiveRegion="polite">{error}</Text>}
      <Button kind="primary" label="Einheiten speichern" disabled={!!error} onPress={() => onDone(days.map((d) => ({ ...d, name: d.name.trim() })))} />
      <Text size={15} color={p.soft} style={{ textAlign: 'center' }}>Eine entfernte Einheit verliert ihren Plan. Ihre Trainings bleiben im Verlauf.</Text>
    </View>
  );
}
