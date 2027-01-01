import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { formatDay, formatShort } from '../domain/dates';
import { formatChange, formatNumber, formatSet, plural, unitLabel } from '../domain/format';
import { allTimeBest, development, inPeriod, type Period, PERIOD_NAMES, periodsFor } from '../domain/stats';
import { progress } from '../domain/training';
import type { Exercise, LoggedSet } from '../domain/types';
import { useApp } from '../ui/app';
import { LineChart, TimeAxis } from '../ui/charts';
import { Button, Segments } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { Page } from '../ui/Page';
import { Text, Title } from '../ui/Text';
import { dayColor, markColor, usePalette } from '../ui/theme';
import { BodyView } from './BodyView';
import { WorkoutPulse } from './WorkoutPulse';
import { WeeksView } from './WeeksView';

type HistoryView = 'exercises' | 'weeks' | 'workouts' | 'body';
const VIEWS: { value: HistoryView; label: string }[] = [{ value: 'exercises', label: 'Übungen' }, { value: 'weeks', label: 'Wochen' }, { value: 'workouts', label: 'Trainings' }, { value: 'body', label: 'Körper' }];

export function HistoryScreen() {
  const { repo, today, day, changed, openSheet, closeSheet, openWorkout, toast } = useApp();
  const p = usePalette();
  const [view, setView] = useState<HistoryView>('exercises');
  const [chosen, setChosen] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const groups = [
    ...repo.days().map((d) => ({ title: d.name, items: repo.plan(d.key).map((i) => i.exercise) })),
    { title: 'Frühere Übungen', items: repo.formerExercises() },
  ].filter((g) => g.items.length);
  const all = groups.flatMap((g) => g.items);
  // Start with an exercise that has something to show.
  const exercise = all.find((e) => e.id === chosen) ?? all.find((e) => repo.hasSets(e.id)) ?? all[0];
  const rows = exercise ? repo.exerciseHistory(exercise.id, 500) : [];
  const bars = progress(rows.slice(-12));
  const best = allTimeBest(rows);
  const workouts = repo.history();

  const remove = (id: string) => {
    const snapshot = repo.deleteWorkout(id);
    changed();
    toast('Training gelöscht', () => {
      if (repo.restoreWorkout(snapshot)) changed();
      else toast('An diesem Tag gibt es für diese Einheit schon ein neues Training.');
    });
  };

  return (
    <Page
      header={<>
      <Title>Verlauf</Title>
      <View style={{ marginTop: 12, marginBottom: 16 }}><Segments options={VIEWS} value={view} onChange={setView} color={() => dayColor(p, day)} /></View>
      </>}
      aside={view === 'exercises' && exercise && <>
          <Text size={15} color={p.soft} style={{ marginTop: 16, marginBottom: 6 }}>
            {bars.length ? 'Bester Satz je Training' : 'Noch kein Eintrag. Sobald du im Training Werte speicherst, siehst du hier, wie du dich steigerst.'}
          </Text>
          {bars.map((b, i) => (
            <View key={i} accessible accessibilityLabel={`${formatShort(b.date)} ${formatSet(b.set, exercise.unit)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 }}>
              <Text size={15} style={{ minWidth: 48 }}>{formatShort(b.date)}</Text>
              <View style={{ flex: 1, height: 28, borderRadius: 4, backgroundColor: p.field }}>
                <View style={{ height: 28, borderRadius: 4, width: `${b.share * 100}%`, backgroundColor: dayColor(p, day) }} />
              </View>
              <Text size={15} weight="semibold" style={{ minWidth: 92 }}>{formatSet(b.set, exercise.unit)}</Text>
            </View>
          ))}
      </>}>
      {view === 'exercises' && exercise && (
        <>
          <Text size={15} weight="medium">Übung</Text>
          <Pressable
            accessibilityRole="button" accessibilityLabel={`Übung: ${exercise.name}, wechseln`}
            onPress={() => openSheet('Übung wählen', <ExercisePicker groups={groups} current={exercise.id} onPick={(id) => { closeSheet(); setChosen(id); }} />)}
            style={{ minHeight: 48, marginTop: 4, borderWidth: 1, borderColor: p.line, borderRadius: 8, backgroundColor: p.field, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text size={17} weight="semibold" style={{ flex: 1 }}>{exercise.name}</Text>
            <Icon name="down" size={20} color={p.soft} />
          </Pressable>
          {best && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
              <Icon name="star" size={20} color={markColor(p, day)} />
              <Text size={17} weight="semibold" style={{ flex: 1 }}>{`Bestwert: ${formatSet(best.set, exercise.unit)} am ${formatShort(best.date)}`}</Text>
            </View>
          )}
          <Development key={exercise.id} rows={rows} exercise={exercise} today={today} color={markColor(p, day)} fill={dayColor(p, day)} />
        </>
      )}

      {view === 'weeks' && <WeeksView />}
      {view === 'body' && <BodyView />}

      {view === 'workouts' && !workouts.length && <Text color={p.soft}>Noch kein Training gespeichert. Nach deinem ersten Satz erscheint es hier.</Text>}
      {view === 'workouts' && workouts.map((w) => {
        const open = expanded === w.id;
        const detail = open ? repo.workoutDetail(w.id) : null;
        return (
          <View key={w.id} style={{ borderTopWidth: 1, borderColor: p.line }}>
            <Pressable
              accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setExpanded(open ? null : w.id)}
              style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 12, height: 28, borderRadius: 3, backgroundColor: dayColor(p, w.day) }} />
              <Text weight="semibold" style={{ flex: 1 }}>{formatDay(w.date, today)}</Text>
              <Text color={p.soft}>{`${repo.dayName(w.day)}, ${plural(w.setCount, 'Satz', 'Sätze')}`}</Text>
            </Pressable>
            {detail && (
              <View style={{ paddingBottom: 14, gap: 8 }}>
                <WorkoutPulse items={detail.items} times={repo.setTimes(w.id)} day={w.day} />
                {!!detail.note && (
                  <View>
                    <Text size={15} weight="semibold">Notiz</Text>
                    <Text size={15} color={p.soft}>{detail.note}</Text>
                  </View>
                )}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                  <Button label="Bearbeiten" onPress={() => openWorkout(w.date, w.day)} style={{ flex: 1 }} />
                  <Button label="Löschen" onPress={() => remove(w.id)} style={{ flex: 1 }} />
                </View>
              </View>
            )}
          </View>
        );
      })}
    </Page>
  );
}

/** Weight and reps below each other on the same time axis, because one often rises while the other falls. */
function Development({ rows, exercise, today, color, fill }: {
  rows: { date: string; sets: LoggedSet[] }[]; exercise: Exercise; today: string; color: string; fill: string;
}) {
  const p = usePalette();
  const [period, setPeriod] = useState<Period>('all');
  const [chosen, setChosen] = useState<string | null>(null);
  if (rows.length < 2) return null;
  const periods = periodsFor(rows[0].date, today);
  const { days, lines } = development(inPeriod(rows, period, today), exercise.unit);
  const names = { weight: 'Gewicht', value: exercise.unit === 'seconds' ? 'Zeit' : 'Wiederholungen', max: 'Geschätztes Maximum' };
  const selected = days.find((d) => d.date === chosen) ?? days[days.length - 1];
  const weighted = lines[0].measure === 'weight';
  return (
    <View style={{ marginTop: 24, gap: 12 }}>
      <Title size={28}>Entwicklung</Title>
      {periods.length > 1 && (
        <Segments options={periods.map((value) => ({ value, label: PERIOD_NAMES[value] }))} value={period} onChange={setPeriod} color={() => fill} />
      )}
      {days.length < 2 ? (
        <Text color={p.soft}>{days.length ? 'In diesem Zeitraum gibt es nur ein Training mit dieser Übung.' : 'In diesem Zeitraum gibt es kein Training mit dieser Übung.'}</Text>
      ) : (
        <>
          <Text size={17} weight="semibold" accessibilityLiveRegion="polite">{`${formatDay(selected.date, today)}: ${formatSet(selected.best, exercise.unit)}`}</Text>
          {lines.filter((l) => l.points.length > 1).map(({ measure, points }) => {
            const unit = measure === 'value' ? unitLabel(exercise.unit) : 'kg';
            const last = points[points.length - 1];
            const change = `${formatChange(Math.round((last.value - points[0].value) * 100) / 100)}\u00a0${unit}`;
            const now = points.find((q) => q.date === selected.date);
            return (
              <View key={measure} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
                  <Text weight="medium">{names[measure]}</Text>
                  <Text color={p.soft}>{`${formatNumber(points[0].value)} → ${formatNumber(last.value)}\u00a0${unit} (${change})`}</Text>
                </View>
                <LineChart
                  points={points} from={days[0].date} to={days[days.length - 1].date} selected={selected.date} onSelect={setChosen} color={color}
                  label={`${names[measure]}, ${change} seit ${formatShort(points[0].date, true)}${now ? `, ${formatShort(now.date)} ${formatNumber(now.value)} ${unit}` : ''}`}
                />
              </View>
            );
          })}
          <TimeAxis from={days[0].date} to={days[days.length - 1].date} />
          <Text size={15} color={p.soft}>
            {weighted
              ? `Gezeigt ist dein schwerster Satz je Tag.${exercise.unit === 'reps' ? ' Das geschätzte Maximum ist das Gewicht, das du wohl einmal heben könntest.' : ''}`
              : 'Gezeigt ist dein bester Satz je Tag.'}
          </Text>
        </>
      )}
    </View>
  );
}

function ExercisePicker({ groups, current, onPick }: { groups: { title: string; items: Exercise[] }[]; current: string; onPick: (id: string) => void }) {
  const p = usePalette();
  return (
    <View style={{ gap: 14 }}>
      {groups.map((g) => (
        <View key={g.title}>
          <Text size={15} color={p.soft}>{g.title}</Text>
          {g.items.map((e) => (
            <Pressable
              key={e.id} onPress={() => onPick(e.id)} accessibilityRole="button" accessibilityState={{ selected: e.id === current }}
              style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: p.line }}>
              <Text size={17} weight={e.id === current ? 'semibold' : 'regular'} style={{ flex: 1 }}>{e.name}</Text>
              {e.id === current && <Icon name="check" size={20} color={p.text} />}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}
