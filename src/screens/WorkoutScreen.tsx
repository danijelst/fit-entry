import * as Haptics from 'expo-haptics';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, PanResponder, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDay, formatShort } from '../domain/dates';
import { formatClock, formatGoal, formatNumber, formatSet, formatSets, formatTargets, plural, unitLabel } from '../domain/format';
import {
  nextOpen, nextSetIndex, parseValue, parseWeight, setAt, setCount, stepValue, stepWeight,
} from '../domain/training';
import { gutter } from '../domain/layout';
import { startValues, suggest, type Suggestion } from '../domain/progression';
import { maxRecord, recordIndex } from '../domain/stats';
import type { Day, LoggedSet, SessionItem } from '../domain/types';
import { DEVICE } from '../native/device';
import { useApp } from '../ui/app';
import { Barbell } from '../ui/Barbell';
import { Button, IconButton } from '../ui/controls';
import { Figure } from '../ui/Figure';
import { Icon } from '../ui/Icon';
import { Text, Title } from '../ui/Text';
import { useLayout } from '../ui/layout';
import { dayColor, font, markColor, usePalette } from '../ui/theme';
import type { StopwatchInfo } from './StopwatchScreen';
import { DaySheet, MotionSheet, NoteSheet, RulesSheet } from './workoutSheets';

export interface RestInfo {
  endsAt: number;
  summary: string;
  /** The set just saved, if it beats all earlier workouts. */
  record: string | null;
  next: { name: string; detail: string };
}

export function WorkoutScreen({ date, day, current, onCurrent, onSelect, onRest, onStopwatch, onSettings, backupDue, onBackup, keyboard }: {
  date: string; day: Day; current: number; onCurrent: (i: number) => void; onSelect: (date: string, day: Day) => void;
  onRest: (r: RestInfo) => void; onStopwatch: (s: StopwatchInfo) => void; onSettings: () => void; backupDue: number; onBackup: (now: boolean) => void; keyboard: boolean;
}) {
  const { repo, today, changed, openSheet, closeSheet, toast } = useApp();
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const { height, content, side, columns, short } = useLayout();
  const [editing, setEditing] = useState<number | null>(null);

  /** Exercise that is logged like last time instead of as suggested. */
  const [plain, setPlain] = useState<string | null>(null);

  const name = repo.dayName(day);
  const session = repo.session(date, day, today);
  const { items } = session;
  const index = Math.min(current, Math.max(0, items.length - 1));
  const item = items[index] as SessionItem | undefined;
  const total = items.reduce((n, i) => n + setCount(i), 0);
  const done = items.reduce((n, i) => n + i.sets.length, 0);

  const go = (i: number) => {
    if (i < 0 || i >= items.length) return;
    setEditing(null);
    onCurrent(i);
  };
  // The responder is created once, so it reads the latest position from here.
  const swipe = useRef((_: 1 | -1) => {});
  swipe.current = (d) => go(index + d);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 60) swipe.current(g.dx < 0 ? 1 : -1);
        },
      }),
    [],
  );

  /** Counts down the rest of the current exercise and shows what comes next. */
  const startRest = (upcoming: SessionItem, set: number, summary: string, record: string | null = null) => {
    const { exercise } = upcoming;
    const past = repo.recentSets(exercise.id, date);
    const plan = plain === exercise.id ? null : suggest(upcoming, past, date);
    const goal = plan || past.length ? startValues(upcoming, set, plan, past[0]?.sets ?? null) : null;
    onRest({
      record, summary,
      endsAt: Date.now() + item!.restSeconds * 1000,
      next: {
        name: exercise.name,
        detail: `Satz ${set + 1} von ${setCount(upcoming)}` + (goal ? `, Vorschlag ${formatSet(goal, exercise.unit)}` : ''),
      },
    });
  };

  const save = (set: LoggedSet) => {
    if (!item) return;
    const isNew = !setAt(item, set.index);
    repo.saveSet(date, day, today, item.exercise.id, set);
    setEditing(null);
    changed();
    const after = repo.session(date, day, today).items;
    const now = after[index];
    const earlier = repo.setsBefore(item.exercise.id, date);
    const max = item.exercise.unit === 'reps' ? maxRecord(now.sets, earlier, set.index) : null;
    const record = recordIndex(now.sets, earlier) === set.index
      ? `Neuer Bestwert: ${formatSet(set, item.exercise.unit)}`
      : max ? `Neues geschätztes Maximum: ${formatNumber(max)}\u00a0kg` : null;
    if (Platform.OS !== 'web')
      void (record ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    if (!isNew) {
      if (record) toast(record);
      return;
    }
    const next = nextOpen(after, index);
    if (!next) {
      toast(`${record ? `${record}. ` : ''}Alle Sätze eingetragen. Gut gemacht!`);
      return;
    }
    if (date !== today || !item.restSeconds) {
      if (record) toast(record);
      onCurrent(next.item);
      return;
    }
    startRest(
      after[next.item], next.set,
      nextSetIndex(now) == null
        ? `${now.exercise.name} ist fertig: ${formatSets(now.sets, now.exercise.unit)}`
        : `${now.exercise.name}, Satz ${set.index + 1}: ${formatSet(set, now.exercise.unit)}`,
      record,
    );
    onCurrent(next.item);
  };

  const clear = (i: number) => {
    if (!item) return;
    const old = setAt(item, i);
    const doneAt = repo.clearSet(date, day, item.exercise.id, i);
    setEditing(null);
    changed();
    if (old)
      toast(`Satz ${i + 1} geleert`, () => {
        repo.saveSet(date, day, today, item.exercise.id, old, doneAt);
        changed();
      });
  };

  // On small screens or with large text everything scrolls instead of being pinned.
  const compact = height / fontScale < 640 || keyboard;
  const open = item ? editing ?? nextSetIndex(item) : null;
  const past = item ? repo.recentSets(item.exercise.id, date) : [];
  const previous = past.length ? past[0] : null;
  const suggestion = item ? suggest(item, past, date) : null;
  const asLast = plain === item?.exercise.id;
  const following = nextOpen(items, index);

  // Side by side, both parts scroll on their own. Otherwise the entry stays below the exercise.
  const two = fontScale < 1.6 ? columns : null;
  const space = { paddingLeft: side.left + gutter(content), paddingRight: side.right + gutter(content) };
  const progress = <Text weight="medium" color="#ffffff" style={{ marginTop: short ? 0 : 8 }}>{`${done} von ${plural(total, 'Satz', 'Sätzen')}`}</Text>;
  const entry = item && (
    <View style={{ ...(two ? { paddingHorizontal: short ? 12 : 20 } : space), paddingBottom: 12, gap: 10 }}>
      {open != null ? (
        <SetEntry
          key={`${date}-${day}-${item.exercise.id}-${open}-${editing != null}-${asLast}`}
          item={item} index={open} previous={previous?.sets ?? null} suggestion={asLast ? null : suggestion} color={dayColor(p, day)}
          onStopwatch={onStopwatch} onSave={save} onClear={editing != null ? () => clear(open) : undefined} onCancel={() => setEditing(null)}
        />
      ) : following ? (
        <Button kind="primary" color={dayColor(p, day)} label={`Weiter: ${items[following.item].exercise.name}`} onPress={() => go(following.item)} style={{ minHeight: 56 }} />
      ) : (
        <Text weight="semibold" style={{ textAlign: 'center', paddingVertical: 16 }}>Alle Sätze eingetragen.</Text>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <View style={{ backgroundColor: dayColor(p, day), paddingTop: insets.top + 8, paddingLeft: side.left + 20, paddingRight: side.right + 20, paddingBottom: short ? 8 : 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Title color="#ffffff" size={name.length > 8 ? 28 : undefined} numberOfLines={2} style={{ flex: 1 }}>{name}</Title>
          {short && progress}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${formatDay(date, today)}, Einheit oder Datum wechseln`}
            onPress={() =>
              openSheet('Einheit und Datum', <DaySheet date={date} day={day} onSelect={(d, t) => { closeSheet(); setEditing(null); onSelect(d, t); }} />)
            }
            style={{ minHeight: 48, borderRadius: 6, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.2)' }}>
            <Text weight="semibold" color="#ffffff">{formatDay(date, today)}</Text>
          </Pressable>
          <IconButton label="Einstellungen" onPress={onSettings}><Icon name="settings" color="#ffffff" /></IconButton>
        </View>
        {items.length > 0 && !keyboard && (
          <View style={{ marginTop: short ? 2 : 8, marginLeft: -20 - side.left, marginRight: -20 - side.right }}>
            <Barbell
              height={short ? 62 : undefined}
              current={index} onSelect={go}
              plates={items.map((i) => ({
                label: `${i.exercise.name}, ${i.sets.length} von ${setCount(i)} Sätzen`, done: nextSetIndex(i) == null,
              }))}
            />
          </View>
        )}
        {!short && progress}
      </View>

      {/* ScrollView replaces responder handlers with its own, so the swipe is on a view around it. */}
      <View style={{ flex: 1, flexDirection: 'row' }}>
      <View {...pan.panHandlers} style={two ? { width: side.left + two[0] } : { flex: 1 }}>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flexGrow: 1, ...(two ? { paddingLeft: side.left + 20, paddingRight: short ? 12 : 20 } : space), paddingVertical: 14, gap: 10 }}>
          {backupDue > 0 && (
            <View style={{ backgroundColor: p.field, borderRadius: 8, padding: 12, gap: 8 }}>
              <Text>{`${plural(backupDue, 'Training ist', 'Trainings sind')} noch nicht gesichert. Geht das ${DEVICE} verloren, sind sie weg.`}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button label="Später" kind="text" color={p.soft} onPress={() => onBackup(false)} />
                <Button label="Sichern" kind="primary" color={dayColor(p, day)} onPress={() => onBackup(true)} />
              </View>
            </View>
          )}
          {item ? (
            <ExerciseInfo item={item} record={recordIndex(item.sets, repo.setsBefore(item.exercise.id, date))} day={day} previous={previous}
              suggestion={suggestion} next={open == null && item.sets.length ? suggest(item, [{ date, sets: item.sets }, ...past], date) : null}
              asLast={asLast} onAsLast={previous ? () => setPlain(asLast ? null : item.exercise.id) : undefined} 
              editing={editing} onEdit={(i) => setEditing(i === editing ? null : i)} />
          ) : (
            <Text color={p.soft}>Diese Einheit hat noch keine Übungen. Unter Plan kannst du welche hinzufügen.</Text>
          )}
          {item && following && date === today && item.restSeconds > 0 && (
            <Button
              label={`Pause starten, ${formatClock(item.restSeconds)}`} hint="Startet von selbst, wenn du einen Satz speicherst"
              onPress={() => startRest(items[following.item], following.set, `Nach ${item.exercise.name}`)}
            />
          )}
          <View style={{ flexDirection: 'row', gap: 4, marginLeft: -14 }}>
            <Button
              kind="text" color={markColor(p, day)} label={session.note ? 'Notiz ändern' : 'Notiz'}
              onPress={() => openSheet('Notiz zum Training', <NoteSheet date={date} day={day} initial={session.note} />)}
            />
            <Button kind="text" color={markColor(p, day)} label="Regeln" onPress={() => openSheet('Regeln', <RulesSheet />)} />
          </View>
          {!!session.note && <Text size={15} color={p.soft}>{session.note}</Text>}
        </View>
        {!two && compact && entry}
      </ScrollView>
      </View>
      {two && (
        <ScrollView style={{ flex: 1, marginRight: side.right }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: 14 }}>
          {entry}
          {!short && !keyboard && <Overview items={items} current={index} day={day} onSelect={go} />}
        </ScrollView>
      )}
      </View>
      {!two && !compact && entry}
    </View>
  );
}

/** All exercises of the unit, for windows with room beside the current one. */
function Overview({ items, current, day, onSelect }: { items: SessionItem[]; current: number; day: Day; onSelect: (i: number) => void }) {
  const p = usePalette();
  return (
    <View style={{ paddingHorizontal: 20, marginTop: 8 }}>
      {items.map((item, i) => (
        <Pressable
          key={item.exercise.id} onPress={() => onSelect(i)} accessibilityRole="button" accessibilityState={{ selected: i === current }}
          style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderColor: p.line }}>
          <Text size={17} weight={i === current ? 'semibold' : 'regular'} numberOfLines={1} style={{ flex: 1 }}>{item.exercise.name}</Text>
          {nextSetIndex(item) == null
            ? <Icon name="check" size={20} width={2.6} color={markColor(p, day)} />
            : <Text color={p.soft}>{`${item.sets.length} von ${setCount(item)}`}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

function ExerciseInfo({ item, record, day, previous, suggestion, next, asLast, onAsLast, editing, onEdit }: {
  suggestion: Suggestion | null; next: Suggestion | null; asLast: boolean; onAsLast?: () => void;
  item: SessionItem; record: number | null; day: Day; previous: { date: string; sets: LoggedSet[] } | null; editing: number | null; onEdit: (i: number) => void;
}) {
  const p = usePalette();
  const { openSheet } = useApp();
  const { exercise: e } = item;
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        {e.imageKey && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Bewegung von ${e.name} groß zeigen`} onPress={() => openSheet(e.name, <MotionSheet exercise={e} day={day} />)}>
            <Figure key={e.id} imageKey={e.imageKey} day={day} repeat={2} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <Title size={30}>{e.name}</Title>
          <Text weight="semibold" style={{ marginTop: 2 }}>{formatTargets(item.targets, e.unit)}{item.restSeconds > 0 && ` · ${formatClock(item.restSeconds)} Pause`}</Text>
          {!!e.cue && <Text size={14} color={p.soft} style={{ marginTop: 2 }}>{e.cue}</Text>}
        </View>
      </View>
      <Text size={15} color={p.soft}>
        {previous ? `Zuletzt am ${formatShort(previous.date)}: ${formatSets(previous.sets, e.unit)}` : 'Noch kein früherer Eintrag'}
      </Text>
      {next ? (
        <Goal title="Nächstes Mal" suggestion={next} item={item} day={day} />
      ) : suggestion && (
        <Goal title="Vorschlag für heute" suggestion={suggestion} item={item} day={day} asLast={asLast} onAsLast={onAsLast} />
      )}
      <View>
        {item.sets.map((s) => (
          <Pressable
            key={s.index}
            onPress={() => onEdit(s.index)}
            accessibilityRole="button"
            accessibilityLabel={`Satz ${s.index + 1}, ${formatSet(s, e.unit)}${s.index === record ? ', Bestwert' : ''}, ändern`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderBottomWidth: 1, borderColor: p.line, backgroundColor: editing === s.index ? p.field : undefined }}>
            <Text size={17} color={p.soft} style={{ minWidth: 52 }}>{`Satz ${s.index + 1}`}</Text>
            <Text size={17} weight="semibold" style={{ flex: 1 }}>{formatSet(s, e.unit)}</Text>
            {s.index === record && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="star" size={18} color={markColor(p, day)} />
                <Text size={15} weight="semibold">Bestwert</Text>
              </View>
            )}
            <Icon name="check" size={20} width={2.6} color={markColor(p, day)} />
          </Pressable>
        ))}
      </View>
    </>
  );
}

function Goal({ title, suggestion, item, day, asLast = false, onAsLast }: {
  title: string; suggestion: Suggestion; item: SessionItem; day: Day; asLast?: boolean; onAsLast?: () => void;
}) {
  const p = usePalette();
  return (
    <View style={{ backgroundColor: p.field, borderRadius: 8, paddingLeft: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ flex: 1, opacity: asLast ? 0.55 : 1 }}>
        <Text size={14} color={p.soft}>{title}</Text>
        <Text size={17} weight="semibold" color={markColor(p, day)}>{formatGoal(suggestion.sets, item.exercise.unit)}</Text>
        <Text size={14} color={p.soft}>{suggestion.reason}</Text>
      </View>
      {onAsLast && !item.sets.length && suggestion.kind !== 'same'
        ? <Button kind="text" color={markColor(p, day)} label={asLast ? 'Vorschlag' : 'Wie zuletzt'} hint={asLast ? 'Füllt die Werte nach dem Vorschlag aus' : 'Füllt die Werte vom letzten Mal aus'} onPress={onAsLast} />
        : <View style={{ width: 12 }} />}
    </View>
  );
}

function SetEntry({ item, index, previous, suggestion, color, onStopwatch, onSave, onClear, onCancel }: {
  item: SessionItem; index: number; previous: LoggedSet[] | null; suggestion: Suggestion | null; color: string;
  onStopwatch: (s: StopwatchInfo) => void; onSave: (s: LoggedSet) => void; onClear?: () => void; onCancel: () => void;
}) {
  const p = usePalette();
  const { unit } = item.exercise;
  const start = setAt(item, index) ?? startValues(item, index, suggestion, previous);
  const [kg, setKg] = useState(start.weightKg == null ? '' : formatNumber(start.weightKg));
  const [value, setValue] = useState(start.value == null ? '' : String(start.value));
  const weight = parseWeight(kg);
  const count = parseValue(value);
  const valid = weight !== undefined && count !== undefined && (weight != null || count != null);
  const time = () => {
    Keyboard.dismiss();
    onStopwatch({
      startedAt: Date.now(), name: item.exercise.name, detail: `Satz ${index + 1} von ${Math.max(setCount(item), index + 1)}`,
      goal: count || item.targets.min, onStop: (seconds) => setValue(String(seconds)),
    });
  };
  const show = (n: number | null) => (n == null ? '' : formatNumber(n));

  return (
    <>
      <View accessibilityLabel={`Satz ${index + 1}`} style={{ backgroundColor: p.field, borderRadius: 12, padding: 10, gap: 6 }}>
        <Stepper
          name="Gewicht" unit="kg" value={kg} invalid={weight === undefined} decimal onChange={setKg}
          onStep={(d) => setKg((v) => show(stepWeight(parseWeight(v) ?? null, d)))}
        />
        <Stepper
          name={unit === 'seconds' ? 'Sekunden' : 'Wiederholungen'} unit={unitLabel(unit)} value={value} invalid={count === undefined} onChange={setValue}
          onStep={(d) => setValue((v) => show(stepValue(parseValue(v) ?? null, d, unit)))}>
          {unit === 'seconds' && (
            <IconButton label="Stoppuhr starten" onPress={time}><Icon name="stopwatch" size={28} color={p.text} /></IconButton>
          )}
        </Stepper>
      </View>
      {onClear && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Abbrechen" onPress={onCancel} style={{ flex: 1 }} />
          <Button label="Satz leeren" onPress={onClear} style={{ flex: 1 }} />
        </View>
      )}
      <Button
        kind="primary" color={color} disabled={!valid} style={{ minHeight: 56 }}
        label={onClear ? `Satz ${index + 1} ändern` : `Satz ${index + 1} speichern`}
        onPress={() => valid && onSave({ index, weightKg: weight, value: count })}
      />
    </>
  );
}

function Stepper({ name, unit, value, invalid, decimal, onChange, onStep, children }: {
  name: string; unit: string; value: string; invalid: boolean; decimal?: boolean; onChange: (v: string) => void; onStep: (d: 1 | -1) => void; children?: ReactNode;
}) {
  const p = usePalette();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const button = (d: 1 | -1) => (
    <IconButton
      label={`${name} ${d === 1 ? 'erhöhen' : 'verringern'}`} size={56} background={p.bg} onPress={() => onStep(d)}
      onLongPress={() => { stop(); timer.current = setInterval(() => onStep(d), 90); }} onPressOut={stop}>
      <Icon name={d === 1 ? 'plus' : 'minus'} color={p.text} />
    </IconButton>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {button(-1)}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <TextInput
          value={value} onChangeText={onChange} selectTextOnFocus maxLength={6} placeholder="–" placeholderTextColor={p.soft}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'} returnKeyType="done" maxFontSizeMultiplier={1.4}
          accessibilityLabel={`${name}, ${unit}`}
          style={{
            fontFamily: font.display, fontSize: 46, color: p.text, padding: 0, height: 56, textAlign: 'right', includeFontPadding: false,
            width: Math.max(1, value.length) * 21 + 6, borderBottomWidth: 2, borderColor: invalid ? p.markA : 'transparent',
          }}
        />
        <Text color={p.soft}>{unit}</Text>
        {children}
      </View>
      {button(1)}
    </View>
  );
}
