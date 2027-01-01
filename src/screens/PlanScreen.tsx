import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import { missingParts, partNames, trainedParts } from '../domain/catalog';
import { formatNumber, formatTargets } from '../domain/format';
import type { BodyPart, Day, PlanItem } from '../domain/types';
import { useApp } from '../ui/app';
import { BodyMap } from '../ui/BodyMap';
import { Button } from '../ui/controls';
import { DayPicker } from '../ui/DayPicker';
import { Figure } from '../ui/Figure';
import { Icon } from '../ui/Icon';
import { Page } from '../ui/Page';
import { Text, Title } from '../ui/Text';
import { dayColor, markColor, usePalette } from '../ui/theme';
import { readWeight, WeightField } from '../ui/WeightField';
import { DaysSheet } from './DaysSheet';
import { PlanBuilder } from './PlanBuilder';
import { ExerciseForm } from './ExerciseForm';
import { ExercisePicker, mainParts } from './ExercisePicker';

export function PlanScreen() {
  const app = useApp();
  const { repo, changed, openSheet, closeSheet, toast } = app;
  const p = usePalette();
  const [chosen, setDay] = useState<Day>(app.day);
  const days = repo.days();
  // The chosen unit may have been removed.
  const day = days.some((d) => d.key === chosen) ? chosen : days[0].key;
  const dayName = repo.dayName(day);
  const [drag, setDrag] = useState<{ from: number; dy: number } | null>(null);
  const [rowHeight, setRowHeight] = useState(68);
  const items = repo.plan(day);
  const trained = trainedParts(items.map((i) => i.exercise));
  const missing = missingParts(days.flatMap((d) => repo.plan(d.key)).map((i) => i.exercise));

  /** Runs a plan change and offers to undo it. */
  const change = (message: string, fn: () => void) => {
    const before = repo.planSnapshot();
    fn();
    changed();
    toast(message, () => {
      repo.restorePlan(before);
      changed();
    });
  };
  const move = (from: number, to: number) => {
    if (from !== to && to >= 0 && to < items.length) change('Reihenfolge geändert', () => repo.moveInPlan(day, from, to));
  };
  const target = drag && Math.max(0, Math.min(items.length - 1, drag.from + Math.round(drag.dy / rowHeight)));
  const drop = () => {
    if (drag && target != null) move(drag.from, target);
    setDrag(null);
  };

  const form = (title: string, mode: 'new' | 'replace' | 'edit', item?: PlanItem, start?: BodyPart[]) =>
    openSheet(title, <ExerciseForm day={day} mode={mode} item={item} start={start} onDone={(message, fn) => { closeSheet(); change(message, fn); }} />);

  const picker = (start: BodyPart[], item?: PlanItem) =>
    openSheet(
      item ? `${item.exercise.name} ersetzen` : `Übungen für ${dayName}`,
      <ExercisePicker
        day={day} replaces={item} start={start}
        onReplace={(input, existingId, kg) => {
          closeSheet();
          change(`${item!.exercise.name} ersetzt`, () => {
            repo.putInPlan(day, input, { replaces: item!.exercise.id, existingId });
            if (kg !== undefined) repo.setDefaultWeight(existingId, kg);
          });
        }}
        onCreate={(parts) => form(item ? `${item.exercise.name} ersetzen` : `Eigene Übung für ${dayName}`, item ? 'replace' : 'new', item, parts)}
      />,
    );

  const build = () =>
    openSheet('Plan erstellen', <PlanBuilder onDone={(plan, next) => { closeSheet(); change('Neuer Plan übernommen', () => repo.replacePlan(plan, next)); }} />);
  const editDays = () =>
    openSheet('Einheiten', <DaysSheet onDone={(next) => { closeSheet(); change('Einheiten gespeichert', () => repo.setDays(next)); }} />);

  const actions = (item: PlanItem, i: number) => {
    const { name, id, imageKey } = item.exercise;
    openSheet(
      name,
      <View style={{ gap: 10, marginTop: 8 }}>
        {!!imageKey && <View style={{ alignItems: 'center', marginBottom: 6 }}><Figure imageKey={imageKey} day={day} width={260} repeat={Infinity} /></View>}
        <Button kind="primary" color={dayColor(p, day)} label="Durch andere Übung ersetzen" onPress={() => picker(mainParts(item), item)} />
        <Button label="Ändern" onPress={() => form(`${name} ändern`, 'edit', item)} />
        <DefaultWeight
          kg={item.exercise.defaultWeight?.kg ?? null} color={dayColor(p, day)}
          onSave={(kg) => { closeSheet(); change(kg ? `${name}: ${formatNumber(kg)} kg als Standard` : `${name}: kein Standardgewicht`, () => repo.setDefaultWeight(id, kg)); }}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Nach oben" disabled={i === 0} style={{ flex: 1 }} onPress={() => { closeSheet(); move(i, i - 1); }} />
          <Button label="Nach unten" disabled={i === items.length - 1} style={{ flex: 1 }} onPress={() => { closeSheet(); move(i, i + 1); }} />
        </View>
        <Button
          kind="text" label="Aus dem Plan entfernen"
          onPress={() => { closeSheet(); change(`${name} entfernt, Einträge bleiben`, () => repo.removeFromPlan(day, id)); }}
        />
      </View>,
    );
  };

  return (
    <Page
      scrollEnabled={!drag}
      header={<>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
        <Title>Plan</Title>
        <Button kind="text" color={markColor(p, day)} label="Einheiten ändern" hint="Anzahl, Namen und Wochentage" onPress={editDays} style={{ marginRight: -14 }} />
      </View>
      <View style={{ marginBottom: 16 }}><DayPicker days={days} value={day} onChange={setDay} /></View>
      </>}
      aside={<>
      {items.map((item, i) => {
        const dragged = drag?.from === i;
        // Rows between the old and the new place make room.
        const offset = !drag || target == null ? 0 : dragged ? drag.dy : i > drag.from && i <= target ? -rowHeight : i < drag.from && i >= target ? rowHeight : 0;
        return (
          <View
            key={item.exercise.id} onLayout={i === 0 ? (e) => setRowHeight(e.nativeEvent.layout.height) : undefined}
            style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: p.line, minHeight: 68, backgroundColor: dragged ? p.field : p.bg, zIndex: dragged ? 1 : 0, transform: [{ translateY: offset }] }}>
            <Pressable onPress={() => actions(item, i)} accessibilityRole="button" accessibilityHint="Ersetzen, ändern, verschieben oder entfernen" style={{ flex: 1, justifyContent: 'center', minHeight: 64 }}>
              <Text size={18} weight="semibold" numberOfLines={1}>{item.exercise.name}</Text>
              <Text size={15} color={p.soft} numberOfLines={1}>{[formatTargets(item.targets, item.exercise.unit), partNames(mainParts(item))].filter(Boolean).join(' · ')}</Text>
            </Pressable>
            <DragHandle color={p.soft} onStart={() => setDrag({ from: i, dy: 0 })} onMove={(dy) => setDrag({ from: i, dy })} onEnd={drop} />
          </View>
        );
      })}
      {!items.length && <Text color={p.soft} style={{ marginBottom: 12 }}>Diese Einheit hat noch keine Übungen.</Text>}
      <Button label="Übung hinzufügen" onPress={() => picker([])} style={{ marginTop: 14 }} />
      <Button label="Plan automatisch erstellen" hint="Nach Zonen, Einheiten und Dauer" onPress={build} style={{ marginTop: 10 }} />
      {missing.length > 0 && (
        <Pressable
          onPress={() => picker(missing)} accessibilityRole="button" accessibilityHint="Zeigt passende Übungen"
          style={({ pressed }) => ({ marginTop: 20, padding: 16, borderRadius: 8, backgroundColor: p.field, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 })}>
          <View style={{ flex: 1 }}>
            <Text size={15} color={p.soft}>In keiner Einheit ein Schwerpunkt</Text>
            <Text size={17} weight="semibold">{partNames(missing)}</Text>
          </View>
          <Icon name="forward" color={p.soft} />
        </Pressable>
      )}
      <Text size={15} color={p.soft} style={{ marginTop: 14 }}>
        Tippe auf eine Übung, um sie zu ersetzen oder zu ändern. Was du schon eingetragen hast, bleibt im Verlauf.
      </Text>
      </>}>
      <View style={{ marginBottom: 16, gap: 6 }}>
        <BodyMap main={trained.main} also={trained.also} day={day} height={250} hint="Zeigt passende Übungen" onPress={picker} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16 }}>
          {[{ label: 'Schwerpunkt', opacity: 1 }, { label: 'Trainiert mit', opacity: 0.45 }].map(({ label, opacity }) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: markColor(p, day), opacity }} />
              <Text size={14} color={p.soft}>{label}</Text>
            </View>
          ))}
        </View>
      </View>
    </Page>
  );
}

function DefaultWeight({ kg, color, onSave }: { kg: number | null; color: string; onSave: (kg: number | null) => void }) {
  const [text, setText] = useState(kg == null ? '' : formatNumber(kg));
  const [touched, setTouched] = useState(false);
  const weight = readWeight(text);
  return (
    <View style={{ gap: 8, marginVertical: 6 }}>
      <WeightField value={text} onChange={(t) => { setText(t); setTouched(true); }} />
      {touched && <Button kind="primary" color={color} label="Standardgewicht speichern" disabled={weight === undefined} onPress={() => weight !== undefined && onSave(weight)} />}
    </View>
  );
}

/** Screen readers use the buttons in the exercise's menu instead. */
function DragHandle({ color, ...handlers }: { color: string; onStart: () => void; onMove: (dy: number) => void; onEnd: () => void }) {
  const latest = useRef(handlers);
  latest.current = handlers;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => latest.current.onStart(),
        onPanResponderMove: (_, g) => latest.current.onMove(g.dy),
        onPanResponderRelease: () => latest.current.onEnd(),
        onPanResponderTerminate: () => latest.current.onEnd(),
      }),
    [],
  );
  return (
    <View {...pan.panHandlers} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: 48, height: 64, alignItems: 'flex-end', justifyContent: 'center' }}>
      <Icon name="handle" color={color} />
    </View>
  );
}
