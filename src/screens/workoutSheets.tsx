import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { addDays, formatLong, fromIsoDate, monthTitle, toIsoDate } from '../domain/dates';
import { shortDay } from '../domain/days';
import { MOTIONS } from '../domain/motion';
import type { Day, Exercise } from '../domain/types';
import { useApp } from '../ui/app';
import { Button, Field, IconButton } from '../ui/controls';
import { DayPicker } from '../ui/DayPicker';
import { Figure } from '../ui/Figure';
import { Icon } from '../ui/Icon';
import { useSheetWidth } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { dayColor, markColor, usePalette } from '../ui/theme';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function MotionSheet({ exercise, day }: { exercise: Exercise; day: Day }) {
  const p = usePalette();
  const width = useSheetWidth();
  const motion = exercise.imageKey ? MOTIONS[exercise.imageKey] : undefined;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ alignItems: 'center' }}>
        <Figure imageKey={exercise.imageKey} day={day} width={Math.min(420, width)} repeat={Infinity} />
      </View>
      {motion && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: markColor(p, day) }} />
          <Text weight="semibold" style={{ flex: 1 }}>{motion.muscles}</Text>
        </View>
      )}
      {!!exercise.cue && <Text>{exercise.cue}</Text>}
    </View>
  );
}

export function DaySheet({ date, day, onSelect }: { date: string; day: Day; onSelect: (date: string, day: Day) => void }) {
  const { repo, today } = useApp();
  const p = usePalette();
  const [month, setMonth] = useState(`${date.slice(0, 7)}-01`);
  const [chosen, setChosen] = useState(day);
  const logged = new Map<string, Day[]>();
  for (const w of repo.history()) logged.set(w.date, [...(logged.get(w.date) ?? []), w.day]);

  const first = fromIsoDate(month);
  const lead = (first.getDay() + 6) % 7;
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length }, (_, i) => addDays(month, i))];
  while (cells.length % 7) cells.push(null);
  const shift = (n: number) => setMonth(toIsoDate(new Date(first.getFullYear(), first.getMonth() + n, 1)));

  // A date with only one logged day opens that one.
  const pick = (d: string) => {
    const days = logged.get(d);
    onSelect(d, days?.length === 1 ? days[0] : chosen);
  };

  return (
    <View style={{ gap: 14, marginTop: 8 }}>
      <DayPicker days={repo.days()} value={chosen} onChange={(d) => { setChosen(d); onSelect(date, d); }} />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton label="Vorheriger Monat" onPress={() => shift(-1)}><Icon name="back" color={p.text} /></IconButton>
        <Text weight="semibold" style={{ flex: 1, textAlign: 'center' }}>{monthTitle(month)}</Text>
        <IconButton label="Nächster Monat" disabled={month.slice(0, 7) >= today.slice(0, 7)} onPress={() => shift(1)}><Icon name="forward" color={p.text} /></IconButton>
      </View>
      <View>
        <View style={{ flexDirection: 'row' }}>
          {WEEKDAYS.map((w) => <Text key={w} size={14} color={p.soft} style={{ flex: 1, textAlign: 'center' }}>{w}</Text>)}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
              const days = d ? logged.get(d) ?? [] : [];
              const on = d === date;
              return (
                <Pressable
                  key={i} disabled={!d || d > today} onPress={() => d && pick(d)} accessible={!!d} accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={d ? `${formatLong(d)}${days.map((x) => `, ${repo.dayName(x)} eingetragen`).join('')}` : undefined}
                  style={{ flex: 1, height: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? dayColor(p, day) : undefined, opacity: d && d > today ? 0.35 : 1 }}>
                  <Text weight={d === today ? 'semibold' : 'regular'} color={on ? '#ffffff' : p.text} maxFontSizeMultiplier={1.4}>{d ? Number(d.slice(8)) : ''}</Text>
                  <Text size={11} weight="semibold" maxFontSizeMultiplier={1.2} color={on ? '#ffffff' : p.soft} style={{ height: 14 }}>{days.map((x) => shortDay(repo.dayName(x))).join(' ')}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

export function NoteSheet({ date, day, initial }: { date: string; day: Day; initial: string }) {
  const { repo, today, changed, closeSheet } = useApp();
  const p = usePalette();
  const [note, setNote] = useState(initial);
  // Every change is stored at once, so closing in any way loses nothing.
  const update = (text: string) => {
    setNote(text);
    repo.saveNote(date, day, today, text);
    changed();
  };
  return (
    <View style={{ gap: 14 }}>
      <Field
        label="Wird beim Tippen gespeichert" value={note} onChangeText={update} multiline maxLength={2000} autoFocus
        placeholder="Zum Beispiel Geräteeinstellung oder wie es lief" style={{ minHeight: 120, paddingVertical: 10, textAlignVertical: 'top' }}
      />
      <Button kind="primary" color={dayColor(p, day)} label="Fertig" onPress={closeSheet} />
    </View>
  );
}

const RULES: [string, string[]][] = [
  ['Vor dem Training', ['5 bis 10 Minuten aufwärmen und 1 bis 2 leichte Sätze.']],
  ['Beim Training', [
    '1 bis 3 Wiederholungen Reserve lassen.',
    'Zuerst mehr Wiederholungen, dann mehr Gewicht: Obere Zahl in allen Sätzen sauber geschafft, dann Gewicht leicht erhöhen. Die App schlägt beides vor.',
    'Technik beim ersten Mal vom Trainer zeigen lassen. Bei Schmerzen abbrechen.',
  ]],
  ['Übrige Tage', [
    '8.000 bis 10.000 Schritte oder 2 × 30 bis 45 Minuten Radfahren oder Gehen.',
    'Liegestütze weiterführen, am Tag vor dem Studio nicht bis zur Erschöpfung.',
  ]],
  ['Ernährung', ['200 bis 300 kcal Defizit.', '140 bis 170 g Eiweiß am Tag (bei gesunden Nieren).']],
];

export function RulesSheet() {
  return (
    <View style={{ gap: 14 }}>
      {RULES.map(([title, lines]) => (
        <View key={title}>
          <Text weight="semibold" size={17}>{title}</Text>
          {lines.map((l) => <Text key={l} style={{ marginTop: 4 }}>{l}</Text>)}
        </View>
      ))}
    </View>
  );
}
