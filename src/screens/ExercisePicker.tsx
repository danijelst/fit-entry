import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { PlanInput, Repository } from '../data/repository';
import { CATALOG, type Choice, choices, DEFAULT_REST, groupOf, partNames, trains } from '../domain/catalog';
import { formatNumber, formatTargets } from '../domain/format';
import type { BodyPart, Day, Exercise, PlanItem } from '../domain/types';
import { useApp } from '../ui/app';
import { BodyMap } from '../ui/BodyMap';
import { Button, IconButton, Segments } from '../ui/controls';
import { Figure } from '../ui/Figure';
import { Icon } from '../ui/Icon';
import { Text, Title } from '../ui/Text';
import { useSheetWidth } from '../ui/Sheet';
import { dayColor, markColor, usePalette } from '../ui/theme';
import { readWeight, WeightField } from '../ui/WeightField';

/** Choose any number of body parts by tapping them on a body. Groups open a close-up to narrow them down. */
export function PartPicker({ value, onChange, day, zoomed = false }: {
  value: BodyPart[]; onChange: (parts: BodyPart[]) => void; day: Day;
  /** Start with the close-up of the chosen group. */
  zoomed?: boolean;
}) {
  const p = usePalette();
  const [closeUp, setCloseUp] = useState(() => (zoomed && value.every((k) => groupOf(value[0])?.parts.includes(k)) ? groupOf(value[0])?.parts ?? null : null));

  const press = (parts: BodyPart[]) => {
    const without = value.filter((k) => !parts.includes(k));
    if (closeUp) {
      // The whole group is chosen on the way in, so the first tap picks one part of it.
      if (closeUp.every((k) => value.includes(k))) return onChange([...value.filter((k) => !closeUp.includes(k)), ...parts]);
      return onChange(without.length < value.length ? without : [...value, ...parts]);
    }
    if (parts.length > 1) {
      setCloseUp(parts);
      if (without.length === value.length) onChange([...value, ...parts]);
    } else onChange(without.length < value.length ? without : [...value, ...parts]);
  };

  return (
    <View style={{ gap: 4 }}>
      <BodyMap main={value} day={day} height={310} onPress={press} closeUp={closeUp} />
      {closeUp && <Button label="Ganzer Körper" onPress={() => setCloseUp(null)} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52 }}>
        <Text accessibilityLiveRegion="polite" weight={value.length ? 'semibold' : 'regular'} color={value.length ? p.text : p.soft} style={{ flex: 1 }}>
          {partNames(value) || 'Tippe auf die Zonen, eine oder mehrere.'}
        </Text>
        {value.length > 0 && <Button kind="text" label="Aufheben" hint="Hebt die Auswahl der Körperpartien auf" color={markColor(p, day)} onPress={() => { onChange([]); setCloseUp(null); }} />}
      </View>
    </View>
  );
}

/** Everything, or only exercises without equipment. */
export function EquipmentFilter({ freeOnly, onChange, day }: { freeOnly: boolean; onChange: (freeOnly: boolean) => void; day: Day }) {
  const p = usePalette();
  return (
    <View style={{ gap: 6 }}>
      <Segments
        options={[{ value: 'all', label: 'Alle Übungen' }, { value: 'free', label: 'Ohne Geräte' }]} color={() => dayColor(p, day)}
        value={freeOnly ? 'free' : 'all'} onChange={(v) => onChange(v === 'free')}
      />
      {freeOnly && <Text size={15} color={p.soft}>Du brauchst nur Boden, Wand und Möbel wie Stuhl oder Tisch.</Text>}
    </View>
  );
}

/** An exercise with the targets it had last, or those of the catalogue. */
export const planItem = (repo: Repository, exercise: Exercise): PlanItem => {
  const entry = Object.hasOwn(CATALOG, exercise.id) ? CATALOG[exercise.id] : undefined;
  return {
    exercise,
    targets: repo.lastTargets(exercise.id) ?? entry?.targets ?? { sets: 3, min: 8, max: 12 },
    restSeconds: entry?.restSeconds ?? DEFAULT_REST,
  };
};

/** Exercises by body part. Adds any number of them to the day, or puts one in place of `replaces`. */
export function ExercisePicker({ day, replaces, start, onReplace, onCreate }: {
  day: Day; replaces?: PlanItem; start: BodyPart[]; onReplace: (choice: PlanInput, id: string, defaultKg?: number | null) => void; onCreate: (parts: BodyPart[]) => void;
}) {
  const { repo, changed } = useApp();
  const p = usePalette();
  const width = useSheetWidth();
  const [parts, setParts] = useState(start);
  const [freeOnly, setFreeOnly] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  /** Default weights as typed. Those of planned exercises are saved at once, others when they are taken. */
  const [weights, setWeights] = useState<Record<string, string>>({});
  const planned = new Set(repo.plan(day).map((i) => i.exercise.id));
  const { main, also } = choices(parts, repo.exercises(), freeOnly);

  const inputOf = ({ exercise }: Choice): PlanInput => planItem(repo, exercise);
  const typeWeight = (id: string, text: string) => {
    setWeights({ ...weights, [id]: text });
    const kg = readWeight(text);
    if (!planned.has(id) || kg === undefined) return;
    repo.setDefaultWeight(id, kg);
    changed();
  };
  const take = (choice: Choice) => {
    const { id } = choice.exercise;
    const kg = Object.hasOwn(weights, id) ? readWeight(weights[id]) : undefined;
    if (replaces) return onReplace(inputOf(choice), id, kg);
    if (added.includes(id)) {
      repo.removeFromPlan(day, id);
      setAdded(added.filter((a) => a !== id));
    } else {
      repo.putInPlan(day, inputOf(choice), { existingId: id });
      if (kg !== undefined) repo.setDefaultWeight(id, kg);
      setAdded([...added, id]);
    }
    changed();
  };

  const row = (choice: Choice) => {
    const { exercise, main, also } = choice;
    const { targets } = inputOf(choice);
    const inPlan = planned.has(exercise.id);
    const mine = added.includes(exercise.id);
    const expanded = open === exercise.id;
    return (
      <View key={exercise.id} style={{ borderTopWidth: 1, borderColor: p.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
          <Pressable
            onPress={() => setOpen(expanded ? null : exercise.id)} accessibilityRole="button" accessibilityLabel={`${exercise.name}, ${partNames(main)}`}
            accessibilityHint="Zeigt Bewegung und Hinweis" accessibilityState={{ expanded }} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 }}>
            {!expanded && <View style={{ width: 84 }}><Figure imageKey={exercise.imageKey} day={day} width={84} /></View>}
            <View style={{ flex: 1 }}>
              <Text size={17} weight="semibold">{exercise.name}</Text>
              <Text size={14} color={p.soft}>{mine || inPlan ? `Im Plan von ${repo.dayName(day)}` : partNames(main) || 'Ohne Körperpartie'}</Text>
            </View>
          </Pressable>
          {inPlan && !mine ? (
            <View style={{ width: 48, alignItems: 'center' }}><Icon name="check" color={p.soft} /></View>
          ) : (
            <IconButton
              label={replaces ? `${exercise.name} nehmen` : mine ? `${exercise.name} wieder entfernen` : `${exercise.name} hinzufügen`}
              background={mine ? dayColor(p, day) : p.field} onPress={() => take(choice)}>
              <Icon name={mine ? 'check' : 'plus'} color={mine ? '#ffffff' : p.text} />
            </IconButton>
          )}
        </View>
        {(expanded || mine) && (
          <View style={{ paddingBottom: 12 }}>
            <WeightField
              value={weights[exercise.id] ?? (exercise.defaultWeight ? formatNumber(exercise.defaultWeight.kg) : '')}
              onChange={(text) => typeWeight(exercise.id, text)}
            />
          </View>
        )}
        {expanded && (
          <View style={{ gap: 8, paddingBottom: 16 }}>
            {!!exercise.imageKey && <View style={{ alignItems: 'center' }}><Figure imageKey={exercise.imageKey} day={day} width={Math.min(320, width - 40)} repeat={Infinity} /></View>}
            {!!exercise.cue && <Text>{exercise.cue}</Text>}
            <Text size={15} color={p.soft}>
              {formatTargets(targets, exercise.unit)}{also.length ? `. Trainiert auch: ${partNames(also)}` : ''}
            </Text>
          </View>
        )}
      </View>
    );
  };

  // The exercise being replaced and those already planned are no choice.
  const free = (list: Choice[]) => (replaces ? list.filter((c) => !planned.has(c.exercise.id)) : list);
  const [first, second] = [free(main), free(also)];
  return (
    <View style={{ gap: 12 }}>
      <Text color={p.soft}>
        {replaces ? `Deine Einträge zu ${replaces.exercise.name} bleiben im Verlauf.` : 'Was möchtest du trainieren?'}
      </Text>
      <PartPicker value={parts} onChange={setParts} day={day} zoomed={!replaces} />
      <EquipmentFilter freeOnly={freeOnly} onChange={setFreeOnly} day={day} />
      <View>
        <Text weight="semibold" color={markColor(p, day)} accessibilityLiveRegion="polite" style={{ marginBottom: 8 }}>
          {!first.length ? 'Keine passende Übung' : first.length === 1 ? '1 passende Übung' : `${first.length} ${parts.length ? 'passende ' : ''}Übungen`}
        </Text>
        {first.map(row)}
        {second.length > 0 && <Title size={24} style={{ marginTop: 20, marginBottom: 8 }}>Trainieren es mit</Title>}
        {second.map(row)}
      </View>
      <Button label="Eigene Übung anlegen" onPress={() => onCreate(parts)} />
    </View>
  );
}

export const mainParts = (item: PlanItem) => trains(item.exercise).main;
