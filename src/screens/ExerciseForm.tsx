import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { CATALOG, DEFAULT_REST, isCatalogExercise, trains } from '../domain/catalog';
import type { BodyPart, Day, PlanItem, Unit } from '../domain/types';
import { useApp } from '../ui/app';
import { Button, Field, Segments } from '../ui/controls';
import { Figure } from '../ui/Figure';
import { Text } from '../ui/Text';
import { dayColor, usePalette } from '../ui/theme';
import { readWeight, WeightField } from '../ui/WeightField';
import { PartPicker } from './ExercisePicker';

export function ExerciseForm({ day, mode, item, start = [], onDone }: {
  day: Day; mode: 'new' | 'replace' | 'edit'; item?: PlanItem; start?: BodyPart[]; onDone: (message: string, change: () => void) => void;
}) {
  const { repo, closeSheet } = useApp();
  const p = usePalette();
  const editing = mode === 'edit' ? item : undefined;
  const [name, setName] = useState(editing?.exercise.name ?? '');
  const [sets, setSets] = useState(String(item?.targets.sets ?? 3));
  const [min, setMin] = useState(String(item?.targets.min ?? 8));
  const [max, setMax] = useState(String(item?.targets.max ?? 12));
  const [rest, setRest] = useState(String(item?.restSeconds ?? DEFAULT_REST));
  const [unit, setUnit] = useState<Unit>(item?.exercise.unit ?? 'reps');
  const [cue, setCue] = useState(editing?.exercise.cue ?? '');
  const [imageKey, setImageKey] = useState(editing?.exercise.imageKey ?? null);
  const [parts, setParts] = useState(editing ? trains(editing.exercise).main : start);
  const [kg, setKg] = useState('');
  const [error, setError] = useState('');

  const locked = !!editing && repo.hasSets(editing.exercise.id);
  /** The body parts of exercises from the catalogue are known. */
  const fixed = !!editing && isCatalogExercise(editing.exercise.id);

  const submit = () => {
    const number = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
    const targets = { sets: number(sets), min: number(min), max: number(max) };
    const restSeconds = number(rest);
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    if (!(targets.sets >= 1 && targets.sets <= 10)) return setError('Sätze: 1 bis 10.');
    if (!(targets.min >= 1 && targets.max <= 999 && targets.min <= targets.max))
      return setError('„von“ und „bis“: 1 bis 999, „von“ nicht größer als „bis“.');
    if (!(restSeconds >= 0 && restSeconds <= 3600)) return setError('Pause: 0 bis 3600 Sekunden.');
    const weight = readWeight(kg);
    if (weight === undefined) return setError('Bitte das Standardgewicht prüfen.');
    const input = { exercise: { name: name.trim(), unit, cue: cue.trim(), imageKey, parts: fixed || !parts.length ? null : parts }, targets, restSeconds };
    if (editing) onDone('Änderung gespeichert', () => repo.editInPlan(day, editing.exercise.id, input));
    else
      onDone(mode === 'replace' ? `${item!.exercise.name} ersetzt` : `${input.exercise.name} hinzugefügt`, () =>
        repo.setDefaultWeight(repo.putInPlan(day, input, { replaces: mode === 'replace' ? item!.exercise.id : undefined }), weight),
      );
  };

  const count = unit === 'seconds' ? 'Sek.' : 'Wdh.';
  const chip = (on: boolean) => ({ minHeight: 48, borderRadius: 8, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: p.field, borderWidth: 2, borderColor: on ? p.text : p.field } as const);
  return (
    <View style={{ gap: 14 }}>
      <Text color={p.soft}>
        {mode === 'replace'
          ? `Deine Einträge zu ${item!.exercise.name} bleiben im Verlauf.`
          : mode === 'edit'
            ? 'Die bisherigen Einträge bleiben bei dieser Übung. Für eine andere Übung nimm Ersetzen.'
            : 'Lege eine Übung an, die noch nicht in der Auswahl ist.'}
      </Text>
      <Field label="Name" value={name} onChangeText={setName} maxLength={60} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field containerStyle={{ flex: 1 }} label="Sätze" value={sets} onChangeText={setSets} keyboardType="number-pad" maxLength={2} selectTextOnFocus />
        <Field containerStyle={{ flex: 1 }} label={`${count} von`} value={min} onChangeText={setMin} keyboardType="number-pad" maxLength={3} selectTextOnFocus />
        <Field containerStyle={{ flex: 1 }} label={`${count} bis`} value={max} onChangeText={setMax} keyboardType="number-pad" maxLength={3} selectTextOnFocus />
      </View>
      {!editing && <WeightField value={kg} onChange={setKg} />}
      <Field label="Hinweis zur Ausführung" value={cue} onChangeText={setCue} maxLength={300} />
      <Field label="Pause nach jedem Satz in Sekunden" value={rest} onChangeText={setRest} keyboardType="number-pad" maxLength={4} selectTextOnFocus />
      <View style={{ gap: 4 }}>
        <Text weight="medium">Gezählt in</Text>
        <Segments options={[{ value: 'reps', label: 'Wiederholungen' }, { value: 'seconds', label: 'Sekunden' }]} value={unit} onChange={setUnit} color={() => dayColor(p, day)} disabled={locked} />
        {locked && <Text size={14} color={p.soft}>Steht fest, weil es schon Einträge gibt.</Text>}
      </View>
      {!fixed && (
        <View style={{ gap: 8 }}>
          <Text weight="medium">Trainiert vor allem</Text>
          <PartPicker value={parts} onChange={setParts} day={day} />
        </View>
      )}
      <View style={{ gap: 4 }}>
        <Text weight="medium">Bild</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
          <Pressable onPress={() => setImageKey(null)} accessibilityRole="radio" accessibilityState={{ checked: !imageKey }} style={[chip(!imageKey), { height: 72 }]}>
            <Text>Kein Bild</Text>
          </Pressable>
          {Object.entries(CATALOG).map(([key, { name }]) => (
            <Pressable key={key} onPress={() => setImageKey(key)} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: imageKey === key }} style={[chip(imageKey === key), { height: 72 }]}>
              <Figure imageKey={key} day={day} width={88} />
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {!!error && <Text weight="semibold" color={p.markA} accessibilityLiveRegion="assertive">{error}</Text>}
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
        <Button label="Abbrechen" onPress={closeSheet} style={{ flex: 1 }} />
        <Button kind="primary" color={dayColor(p, day)} label={mode === 'replace' ? 'Übung ersetzen' : mode === 'edit' ? 'Speichern' : 'Hinzufügen'} onPress={submit} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
