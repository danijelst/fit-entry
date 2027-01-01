import { useState } from 'react';
import { View } from 'react-native';
import { partNames } from '../domain/catalog';
import { formatShort } from '../domain/dates';
import { formatNumber, formatThousands, plural } from '../domain/format';
import { readReminder } from '../domain/reminder';
import type { BodyPart } from '../domain/types';
import { firstWeek, planReached, plannedPerWeek, setsFor, type Week, WEEKS, weeks as toWeeks, zoneLevels, zoneSets } from '../domain/weeks';
import { useApp } from '../ui/app';
import { BodyMap, shade } from '../ui/BodyMap';
import { WeekBars } from '../ui/charts';
import { Button, Segments } from '../ui/controls';
import { Text, Title } from '../ui/Text';
import { dayColor, markColor, usePalette } from '../ui/theme';

type Measure = 'sets' | 'volume' | 'workouts';
const MEASURES: { value: Measure; label: string }[] = [{ value: 'sets', label: 'Sätze' }, { value: 'volume', label: 'Volumen' }, { value: 'workouts', label: 'Häufigkeit' }];
const EXPLAIN: Record<Measure, string> = {
  sets: 'Alle eingetragenen Sätze.',
  volume: 'Gewicht mal Wiederholungen, über alle Sätze zusammengezählt.',
  workouts: 'Die Linie zeigt, wie viele Trainings dein heutiger Plan pro Woche vorsieht.',
};
const countSets = (n: number) => `${formatNumber(n)} ${n === 1 ? 'Satz' : 'Sätze'}`;

/** The last weeks: sets, moved weight, workouts, and which zones one week trained. */
export function WeeksView() {
  const { repo, today, day } = useApp();
  const p = usePalette();
  const [measure, setMeasure] = useState<Measure>('sets');
  const [selected, setSelected] = useState(WEEKS - 1);
  const [zone, setZone] = useState<BodyPart[] | null>(null);
  const [all, setAll] = useState(false);

  const list = toWeeks(repo.setsSince(firstWeek(today)), today);
  const week = list[selected];
  const planned = plannedPerWeek(repo.days(), readReminder(repo.setting('reminder')));
  const history = repo.history();
  const { reached, of } = planReached(list, planned, history.length ? history[history.length - 1].date : today);
  const name = (i: number) => (i === WEEKS - 1 ? 'Diese Woche' : `${formatShort(list[i].start)} bis ${formatShort(list[i].end)}`);
  const value = (w: Week) => ({
    sets: `${plural(w.sets, 'Satz', 'Sätze')} in ${plural(w.workouts, 'Training', 'Trainings')}`,
    volume: `${formatThousands(w.volume)}\u00a0kg bewegt`,
    workouts: `${plural(w.workouts, 'Training', 'Trainings')}, geplant ${planned}`,
  }[measure]);
  const describe = (i: number) => `${name(i)}: ${value(list[i])}`;
  const zones = zoneSets(week.rows);
  const trained = zones.filter((z) => z.sets);
  const idle = zones.filter((z) => !z.sets);
  const color = markColor(p, day);

  return (
    <View style={{ gap: 12 }}>
      <Segments options={MEASURES} value={measure} onChange={setMeasure} color={() => dayColor(p, day)} />
      <Text size={17} weight="semibold" accessibilityLiveRegion="polite">{describe(selected)}</Text>
      <WeekBars
        weeks={list.map((w) => ({ start: w.start, value: w[measure] }))} target={measure === 'workouts' ? planned : undefined}
        selected={selected} onSelect={setSelected} color={color} describe={describe}
      />
      <Text size={15} color={p.soft}>
        {EXPLAIN[measure]}
        {measure === 'workouts' && of > 0 && ` Erreicht hast du das in ${reached} von ${of} abgeschlossenen ${of === 1 ? 'Woche' : 'Wochen'}.`}
      </Text>

      <Title size={28} style={{ marginTop: 14 }}>Sätze pro Muskelzone</Title>
      {trained.length ? (
        <>
          <Text size={17} weight="semibold" accessibilityLiveRegion="polite">
            {zone ? `${partNames(zone)}: ${countSets(setsFor(zone, week.rows))}` : name(selected)}
          </Text>
          <BodyMap main={[]} levels={zoneLevels(week.rows)} day={day} height={250} hint="Zeigt die Sätze dieser Zone" onPress={setZone} />
          <View accessible accessibilityLabel="Je kräftiger die Farbe, desto mehr Sätze" style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
            <Text size={14} color={p.soft}>Wenig Sätze</Text>
            {[0.1, 0.4, 0.7, 1].map((l) => <View key={l} style={{ width: 20, height: 12, borderRadius: 3, backgroundColor: color, opacity: shade(l) }} />)}
            <Text size={14} color={p.soft}>Viele Sätze</Text>
          </View>
          {idle.length > 0 && (
            <Text>
              <Text weight="semibold">{selected === WEEKS - 1 ? 'Noch nicht trainiert: ' : 'Nicht trainiert: '}</Text>
              {idle.map((z) => z.label).join(', ')}
            </Text>
          )}
          {all && trained.map((z) => (
            <View key={z.label} accessible accessibilityLabel={`${z.label}: ${countSets(z.sets)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text size={15} style={{ width: 150 }}>{z.label}</Text>
              <View style={{ flex: 1, height: 16, borderRadius: 4, backgroundColor: p.field }}>
                <View style={{ height: 16, borderRadius: 4, width: `${(z.sets / trained[0].sets) * 100}%`, backgroundColor: color }} />
              </View>
              <Text size={15} weight="semibold" style={{ minWidth: 32, textAlign: 'right' }}>{formatNumber(z.sets)}</Text>
            </View>
          ))}
          <Button label={all ? 'Liste ausblenden' : 'Alle Zonen als Liste'} onPress={() => setAll(!all)} />
          <Text size={15} color={p.soft}>Ein Satz zählt ganz für den Schwerpunkt einer Übung und halb für Zonen, die nur mittrainiert werden.</Text>
        </>
      ) : (
        <Text color={p.soft}>In dieser Woche ist kein Satz eingetragen.</Text>
      )}
    </View>
  );
}
