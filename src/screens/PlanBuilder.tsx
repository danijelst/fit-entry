import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { BODY_PARTS, partNames } from '../domain/catalog';
import { MAX_DAYS, shortDay, withCount } from '../domain/days';
import { formatTargets } from '../domain/format';
import { another, assign, type Assignment, type DraftPlan, draftPlan, DURATIONS, minutes, notTrained, partsOf, type Source, type Split, units } from '../domain/planner';
import type { BodyPart, Day, PlanItem, TrainingDay } from '../domain/types';
import { useApp } from '../ui/app';
import { Button, IconButton, Segments } from '../ui/controls';
import { Figure } from '../ui/Figure';
import { Icon } from '../ui/Icon';
import { useSheetTop } from '../ui/Sheet';
import { Text, Title } from '../ui/Text';
import { dayColor, markColor, usePalette } from '../ui/theme';
import { EquipmentFilter, PartPicker, planItem } from './ExercisePicker';

const ALL = BODY_PARTS.map((b) => b.key);
const same = (a: Assignment, b: Assignment) => Object.keys(a).every((d) => a[d].length === b[d]?.length && a[d].every((k) => b[d].includes(k)));

/** Makes a plan from body parts, days and time. Nothing is stored before `onDone`. */
export function PlanBuilder({ onDone }: { onDone: (plan: Record<Day, PlanItem[]>, days: TrainingDay[]) => void }) {
  const { repo } = useApp();
  const p = usePalette();
  const [step, show] = useState<'parts' | 'days' | 'plan'>('parts');
  const toTop = useSheetTop();
  const setStep = (next: typeof step) => { show(next); toTop(); };
  const [parts, setParts] = useState<BodyPart[]>([]);
  const [training, setTraining] = useState(() => repo.days());
  const keys = training.map((d) => d.key);
  const [days, setDays] = useState<Assignment>({});
  const [time, setTime] = useState(60);
  const [freeOnly, setFreeOnly] = useState(false);
  const [plan, setPlan] = useState<DraftPlan>({});

  const source = (): Source => {
    const stored = repo.exercises();
    const used = new Set(stored.filter((e) => repo.hasSets(e.id)).map((e) => e.id));
    return { stored, itemOf: (e) => planItem(repo, e), familiar: (id) => used.has(id), freeOnly };
  };

  /** Often enough or with much to train, dividing leaves more time for each part. */
  const usual = (count: number): Split => (count > 2 || units(parts).length > 6 ? 'split' : 'both');

  if (step === 'parts') {
    return (
      <View style={{ gap: 12 }}>
        <Text color={p.soft}>Was möchtest du trainieren?</Text>
        <PartPicker value={parts} onChange={setParts} day={keys[0]} />
        {parts.length < ALL.length && <Button label="Alles auswählen" onPress={() => setParts(ALL)} />}
        <Button
          kind="primary" label="Weiter" disabled={!parts.length}
          onPress={() => { setDays(assign(parts, usual(keys.length), keys)); setStep('days'); }}
        />
      </View>
    );
  }

  if (step === 'days') {
    const split = (['both', 'split'] as Split[]).find((s) => same(days, assign(parts, s, keys)));
    const toggle = (group: BodyPart[], day: Day) => {
      const has = (d: Day) => group.every((k) => days[d].includes(k));
      const set = (d: Day, on: boolean) => [...days[d].filter((k) => !group.includes(k)), ...(on ? group : [])];
      if (!has(day)) return setDays({ ...days, [day]: set(day, true) });
      // Every part stays on at least one day, so the last one hands it on to the next.
      const alone = !keys.some((d) => d !== day && has(d));
      const next = keys[(keys.indexOf(day) + 1) % keys.length];
      if (next !== day) setDays({ ...days, [day]: set(day, false), ...(alone ? { [next]: set(next, true) } : {}) });
    };
    const setCount = (count: number) => {
      const next = withCount([...training, ...repo.days().slice(training.length)], count, repo.usedDays());
      setTraining(next);
      setDays(assign(parts, usual(count), next.map((d) => d.key)));
    };
    return (
      <View style={{ gap: 20 }}>
        <View style={{ gap: 8 }}>
          <Title size={24}>Einheiten</Title>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {Array.from({ length: MAX_DAYS }, (_, i) => i + 1).map((n) => (
              <Pressable
                key={n} onPress={() => setCount(n)} accessibilityRole="radio" accessibilityLabel={n === 1 ? '1 Einheit' : `${n} Einheiten`} accessibilityState={{ checked: n === keys.length }}
                style={{ flex: 1, minHeight: 48, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: n === keys.length ? p.A : p.field }}>
                <Text size={20} weight="display" color={n === keys.length ? '#ffffff' : p.text}>{n}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Title size={24}>Dauer pro Training</Title>
          <Segments options={DURATIONS.map((d) => ({ value: String(d), label: `${d} Min.` }))} value={String(time)} onChange={(v) => setTime(Number(v))} />
        </View>
        <View style={{ gap: 8 }}>
          <Title size={24}>Geräte</Title>
          <EquipmentFilter freeOnly={freeOnly} onChange={setFreeOnly} day={keys[0]} />
        </View>
        {keys.length > 1 && <View style={{ gap: 8 }}>
          <Title size={24}>Verteilung</Title>
          <Segments
            options={[{ value: 'both', label: keys.length === 2 ? 'Alles in beiden' : 'Alles in jeder' }, { value: 'split', label: 'Aufgeteilt' }]}
            value={split ?? ('' as Split)} onChange={(s) => setDays(assign(parts, s, keys))}
          />
          <View>
            {units(parts).map((group) => (
              <View key={group[0]} style={{ ...(keys.length > 3 ? {} : { flexDirection: 'row', alignItems: 'center' }), gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderColor: p.line }}>
                <Text style={keys.length > 3 ? undefined : { flex: 1 }}>{partNames(group)}</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>{training.map(({ key: day, name }) => {
                  const on = group.every((k) => days[day].includes(k));
                  return (
                    <Pressable
                      key={day} onPress={() => toggle(group, day)} accessibilityRole="checkbox" accessibilityLabel={`${partNames(group)} in ${name}`} accessibilityState={{ checked: on }}
                      style={{ ...(keys.length > 3 ? { flex: 1 } : { width: 52 }), minHeight: 48, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? dayColor(p, day) : p.field }}>
                      <Text size={20} weight="display" color={on ? '#ffffff' : p.text}>{shortDay(name)}</Text>
                    </Pressable>
                  );
                })}</View>
              </View>
            ))}
          </View>
        </View>}
        <View style={{ gap: 10 }}>
          <Button kind="primary" label="Plan zusammenstellen" onPress={() => { setPlan(draftPlan(days, time, source())); setStep('plan'); }} />
          <Button label="Zurück zu den Zonen" onPress={() => setStep('parts')} />
        </View>
      </View>
    );
  }

  const swap = (day: Day, at: number) => {
    const { slots, left } = plan[day]!;
    const next = another(slots, at, source());
    if (next) setPlan({ ...plan, [day]: { left, slots: slots.map((s, i) => (i === at ? next : s)) } });
  };
  const missing = notTrained(days, plan);
  return (
    <View style={{ gap: 20 }}>
      {training.map(({ key: day, name }) => {
        // Without equipment, some parts have no exercise at all.
        const draft = plan[day]?.slots.length ? plan[day] : null;
        return (
          <View key={day}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
              <Title size={26} color={markColor(p, day)}>{name}</Title>
              {draft && <Text color={p.soft}>{`etwa ${minutes(draft.slots.map((s) => s.item))} Minuten`}</Text>}
            </View>
            {!draft && <Text color={p.soft}>{repo.plan(day).length ? 'Bleibt, wie sie ist.' : 'Noch ohne Übungen.'}</Text>}
            {draft?.slots.map(({ item }, i) => (
              <View key={item.exercise.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderColor: p.line }}>
                <View style={{ width: 84 }}><Figure imageKey={item.exercise.imageKey} day={day} width={84} /></View>
                <View style={{ flex: 1 }}>
                  <Text size={17} weight="semibold">{item.exercise.name}</Text>
                  <Text size={14} color={p.soft}>{`${formatTargets(item.targets, item.exercise.unit)} · ${partNames(partsOf(draft.slots[i]))}`}</Text>
                </View>
                <IconButton label={`${item.exercise.name} tauschen`} background={p.field} onPress={() => swap(day, i)}><Icon name="swap" color={p.text} /></IconButton>
              </View>
            ))}
          </View>
        );
      })}
      {missing.length > 0 && (
        <View style={{ padding: 16, borderRadius: 8, backgroundColor: p.field }}>
          <Text weight="semibold">Nicht als Schwerpunkt dabei</Text>
          <Text size={15} color={p.soft}>{`${partNames(missing)}. ${freeOnly ? 'Nicht für jede Zone gibt es eine Übung ohne Geräte. ' : ''}Mit mehr Zeit oder weniger Zonen passt mehr hinein.`}</Text>
        </View>
      )}
      <View style={{ gap: 10 }}>
        <Button
          kind="primary" label="Plan übernehmen" disabled={keys.every((d) => !plan[d]?.slots.length)}
          onPress={() => onDone(Object.fromEntries(keys.flatMap((d) => (plan[d]?.slots.length ? [[d, plan[d].slots.map((s) => s.item)]] : []))), training)}
        />
        <Text size={15} color={p.soft} style={{ textAlign: 'center' }}>{repo.days().length > keys.length ? `Ersetzt deinen jetzigen Plan, danach ${keys.length === 1 ? 'bleibt eine Einheit' : `bleiben ${keys.length} Einheiten`}. ` : 'Ersetzt deinen jetzigen Plan. '}Deine Einträge bleiben im Verlauf.</Text>
        <Button label="Zurück zu Einheiten und Dauer" onPress={() => setStep('days')} />
      </View>
    </View>
  );
}
