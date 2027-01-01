import { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { formatTime } from '../domain/dates';
import { formatSets } from '../domain/format';
import { type Beat, blocks, exercisePulse, pulseStats, pulseWindow, type SetTime } from '../domain/pulse';
import type { Day, Exercise, LoggedSet } from '../domain/types';
import { HEALTH } from '../native/device';
import { readPulse } from '../native/health';
import { PulseChart } from '../ui/charts';
import { Text } from '../ui/Text';
import { markColor, usePalette } from '../ui/theme';
import { AllowHealth } from './BodyView';

/** The exercises of a workout with their sets, when each was done, and the pulse at that time. */
export function WorkoutPulse({ items, times, day }: { items: { exercise: Exercise; sets: LoggedSet[] }[]; times: SetTime[]; day: Day }) {
  const p = usePalette();
  const window = pulseWindow(times);
  const [from, to] = [window?.from, window?.to];
  /** Null when not allowed, undefined while reading. */
  const [beats, setBeats] = useState<Beat[] | null | 'failed' | undefined>();
  const [chosen, setChosen] = useState<string | null>(null);

  const load = useCallback(() => {
    if (from != null && to != null) readPulse(from, to).then(setBeats, () => setBeats('failed'));
  }, [from, to]);
  useEffect(() => {
    load();
    // A watch often hands over its values only minutes after the workout.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && load());
    return () => sub.remove();
  }, [load]);

  const list = blocks(times);
  const measured = Array.isArray(beats) && beats.length ? beats : null;
  const total = measured && pulseStats(measured);
  const number = (id: string) => items.findIndex((i) => i.exercise.id === id) + 1;
  return (
    <>
      {measured && total && from != null && to != null && (
        <View style={{ gap: 4, marginBottom: 4 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
            <Text weight="semibold">Puls</Text>
            <Text color={p.soft}>{`Ø ${total.average}, höchstens ${total.max}`}</Text>
          </View>
          <PulseChart
            beats={measured} from={from} to={to} blocks={list.map((b) => ({ ...b, number: number(b.exerciseId) }))} selected={chosen}
            onSelect={(id) => setChosen(id === chosen ? null : id)} color={markColor(p, day)}
            label={`Puls im Training, durchschnittlich ${total.average}, höchstens ${total.max}`}
          />
          <Text size={14} color={p.soft}>Die Nummern gehören zu den Übungen darunter. Die Pause vor einem Satz zählt zu seiner Übung.</Text>
        </View>
      )}
      {items.map((i, n) => {
        const own = times.filter((t) => t.exerciseId === i.exercise.id).map((t) => formatTime(t.at));
        const pulse = measured && exercisePulse(measured, list, i.exercise.id);
        const clock = own.length ? `${own[0]}${own[own.length - 1] === own[0] ? '' : ` bis ${own[own.length - 1]}`}\u00a0Uhr` : null;
        return (
          <View key={i.exercise.id} style={chosen === i.exercise.id && { backgroundColor: p.field, borderRadius: 6, padding: 8, marginHorizontal: -8 }}>
            <Text size={15} weight="semibold">{`${measured ? `${n + 1}. ` : ''}${i.exercise.name}`}</Text>
            <Text size={15} color={p.soft}>{formatSets(i.sets, i.exercise.unit)}</Text>
            {clock && <Text size={15} color={p.soft}>{`${clock}${pulse ? `, Puls Ø ${pulse.average}, höchstens ${pulse.max}` : ''}`}</Text>}
          </View>
        );
      })}
      {!times.length && items.length > 0 && <Text size={14} color={p.soft}>Für dieses Training sind keine Uhrzeiten gespeichert, deshalb fehlt der Puls.</Text>}
      {Array.isArray(beats) && !beats.length && <Text size={14} color={p.soft}>{`In ${HEALTH} gibt es für diese Zeit keinen Puls.`}</Text>}
      {beats === 'failed' && <Text size={14} color={p.soft}>Der Puls konnte nicht gelesen werden.</Text>}
      {beats === null && times.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text size={14} color={p.soft}>Den Puls zu diesen Zeiten darf Fit Entry noch nicht lesen.</Text>
          <AllowHealth onDone={load} />
        </View>
      )}
    </>
  );
}
