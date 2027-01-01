import { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { formatShort } from '../domain/dates';
import { formatChange, formatNumber } from '../domain/format';
import { BODY_MEASURES, type BodyData, daily, type HealthAccess } from '../domain/health';
import { inPeriod, type Period, PERIOD_NAMES, periodsFor } from '../domain/stats';
import { DEVICE, HEALTH } from '../native/device';
import { healthAccess, openHealthSettings, readBody, requestHealthPermission } from '../native/health';
import { useApp } from '../ui/app';
import { LineChart, TimeAxis } from '../ui/charts';
import { Button, Segments } from '../ui/controls';
import { Text } from '../ui/Text';
import { dayColor, markColor, usePalette } from '../ui/theme';

/** How the values of a body scale developed, all on the same time axis. They are read each time and never stored. */
export function BodyView() {
  const { today, day } = useApp();
  const p = usePalette();
  const [state, setState] = useState<{ access: HealthAccess | 'loading' | 'failed'; data?: BodyData }>({ access: 'loading' });
  const [period, setPeriod] = useState<Period>('all');
  const [chosen, setChosen] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const access = await healthAccess();
      setState(access === 'ready' ? { access, data: await readBody(today) } : { access });
    } catch {
      setState({ access: 'failed' });
    }
  }, [today]);
  useEffect(() => {
    void load();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void load());
    return () => sub.remove();
  }, [load]);

  const { access, data } = state;
  if (access === 'loading') return null;
  if (access === 'failed') return <View style={{ gap: 14 }}><Text>Die Körperwerte konnten nicht gelesen werden.</Text><Button label="Noch einmal versuchen" onPress={() => void load()} /></View>;
  if (access === 'blocked') return <Text>{`Körperwerte kommen aus ${HEALTH}. Diese Installation darf sie nicht lesen, weil sie ohne die Freigabe dafür signiert wurde.`}</Text>;
  if (!data) return <Text>{`Körperwerte kommen aus ${HEALTH}, das auf diesem ${DEVICE} fehlt oder veraltet ist.`}</Text>;

  const denied = BODY_MEASURES.filter((m) => !data[m.key]);
  const all = BODY_MEASURES.map((m) => ({ ...m, rows: daily(data[m.key] ?? [], m.digits) })).filter((m) => m.rows.length);
  const first = all.map((m) => m.rows[0].date).sort()[0];
  const shown = all.map((m) => ({ ...m, rows: inPeriod(m.rows, period, today) })).filter((m) => m.rows.length);
  const dates = shown.flatMap((m) => m.rows.map((r) => r.date)).sort();
  const [from, to] = [dates[0], dates[dates.length - 1]];
  const selected = chosen && dates.includes(chosen) ? chosen : to;
  const periods = first ? periodsFor(first, today) : [];

  return (
    <View style={{ gap: 20 }}>
      {periods.length > 1 && (
        <Segments options={periods.map((value) => ({ value, label: PERIOD_NAMES[value] }))} value={period} onChange={setPeriod} color={() => dayColor(p, day)} />
      )}
      {shown.map(({ key, name, unit, digits, rows }) => {
        const last = rows[rows.length - 1];
        // Another value may be missing on the day chosen in one chart.
        const now = rows.find((r) => r.date === selected);
        const text = (n: number) => `${formatNumber(n)}\u00a0${unit}`;
        const change = `${formatChange(Number((last.value - rows[0].value).toFixed(digits)))}\u00a0${unit === '%' ? '%-Punkte' : unit} seit ${formatShort(rows[0].date, true)}`;
        const value = now ? `${text(now.value)} am ${formatShort(now.date)}` : `Kein Wert am ${formatShort(selected)}`;
        return (
          <View key={key} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
              <Text weight="semibold">{name}</Text>
              <Text weight="semibold">{value}</Text>
            </View>
            {rows.length > 1 && (
              <>
                <Text size={15} color={p.soft}>{change}</Text>
                <LineChart points={rows} from={from} to={to} selected={selected} onSelect={setChosen} color={markColor(p, day)} label={`${name}, ${change}, ${value}`} />
              </>
            )}
          </View>
        );
      })}
      {from !== to && <TimeAxis from={from} to={to} />}
      {!shown.length && denied.length < BODY_MEASURES.length && (
        <Text color={p.soft}>{all.length ? 'In diesem Zeitraum gibt es keine Körperwerte.' : `In ${HEALTH} sind noch keine Körperwerte gespeichert.`}</Text>
      )}
      {denied.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text color={p.soft}>{`Nicht freigegeben: ${denied.map((m) => m.name).join(', ')}.`}</Text>
          <AllowHealth onDone={load} />
        </View>
      )}
      {shown.length > 0 && <Text size={15} color={p.soft}>{`Direkt aus ${HEALTH} gelesen, je Tag der letzte Wert. Fit Entry speichert diese Werte nicht.`}</Text>}
    </View>
  );
}

/** Android stops showing the question after two refusals. Then only Health Connect itself can change it. */
export function AllowHealth({ onDone }: { onDone: () => void }) {
  const { day } = useApp();
  const p = usePalette();
  return (
    <View style={{ gap: 8 }}>
      <Button kind="primary" color={dayColor(p, day)} label="Zugriff erlauben" onPress={() => void requestHealthPermission().then(onDone).catch(openHealthSettings)} />
      <Button label={`${HEALTH} öffnen`} onPress={openHealthSettings} />
    </View>
  );
}
