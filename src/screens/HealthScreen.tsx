import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { fromIsoDate, weekdayLong, weekdayShort } from '../domain/dates';
import { formatNumber, formatThousands, plural } from '../domain/format';
import {
  CARDIO_TARGET, cardioThisWeek, HEALTH_ASKED, type HealthAccess, type HealthData, lastSevenDays, STEP_TARGET, weightTrend,
} from '../domain/health';
import { DEVICE, HEALTH } from '../native/device';
import { HEALTH_HIDES_DENIAL, healthAccess, installHealthProvider, openHealthSettings, readHealth, requestHealthPermission } from '../native/health';
import { useApp } from '../ui/app';
import { Button } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { Page } from '../ui/Page';
import { Text, Title } from '../ui/Text';
import { dayColor, usePalette } from '../ui/theme';

type State = { access: HealthAccess | 'loading' | 'failed'; data?: HealthData };

export function HealthScreen() {
  const { repo, today } = useApp();
  const p = usePalette();
  const [state, setState] = useState<State>({ access: 'loading' });

  // Values are read each time the area opens and only kept while it is visible.
  const load = useCallback(async () => {
    try {
      const access = await healthAccess();
      if (access !== 'ready') return setState({ access });
      // Asked again once the app reads more than before. Android then only shows what is new.
      if (repo.setting('health_asked') !== HEALTH_ASKED) {
        repo.setSetting('health_asked', HEALTH_ASKED);
        await requestHealthPermission();
      }
      setState({ access, data: await readHealth(today) });
    } catch {
      setState({ access: 'failed' });
    }
  }, [repo, today]);
  useEffect(() => {
    void load();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void load());
    return () => sub.remove();
  }, [load]);

  const { access, data } = state;
  const nothingAllowed = data && !data.steps && !data.weight && !data.cardio;
  return (
    <Page
      header={<Title style={{ marginBottom: 12 }}>Gesundheit</Title>}
      aside={data && !nothingAllowed && (
        <>
          <Weight rows={data.weight} />
          <Cardio sessions={data.cardio} today={today} />
          <Section>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Icon name="lock" size={22} color={p.soft} />
              <Text size={15} color={p.soft} style={{ flex: 1 }}>{`Direkt aus ${HEALTH} gelesen. Fit Entry speichert diese Werte nicht. Alle Körperwerte und deinen Puls im Training findest du unter Verlauf.`}</Text>
            </View>
          </Section>
          {HEALTH_HIDES_DENIAL && (
            <View style={{ gap: 8 }}>
              <Text size={15} color={p.soft}>Fehlen Werte? Apple verrät der App nicht, was du erlaubt hast. Prüfe es in der App „Health“ bei den Zugriffsrechten von Fit Entry.</Text>
              <Button label="Health öffnen" onPress={openHealthSettings} />
            </View>
          )}
        </>
      )}>
      {access === 'blocked' && <Text>{`Diese Installation darf ${HEALTH} nicht lesen, weil sie ohne die Freigabe dafür signiert wurde. Training, Verlauf und Plan funktionieren ohne sie.`}</Text>}
      {access === 'unsupported' && <Text>Auf diesem Gerät gibt es keine Gesundheitsdaten, die Fit Entry lesen kann. Training, Verlauf und Plan funktionieren ohne sie.</Text>}
      {access === 'needs-provider' && (
        <View style={{ gap: 14 }}>
          <Text>{`Schritte, Gewicht und Radfahren kommen aus ${HEALTH}. Die App fehlt auf diesem ${DEVICE} oder ist veraltet.`}</Text>
          <Button kind="primary" color={dayColor(p, 'B')} label="Health Connect holen" onPress={() => void installHealthProvider()} />
        </View>
      )}
      {access === 'failed' && (
        <View style={{ gap: 14 }}>
          <Text>Die Gesundheitsdaten konnten nicht gelesen werden.</Text>
          <Button label="Noch einmal versuchen" onPress={() => void load()} />
        </View>
      )}
      {data && (nothingAllowed ? (
        <View style={{ gap: 14 }}>
          <Text>{`Fit Entry darf noch keine Werte lesen. Erlaube Schritte, Gewicht und Training in ${HEALTH}.`}</Text>
          <Button kind="primary" color={dayColor(p, 'B')} label="Zugriff erlauben" onPress={() => void requestHealthPermission().then(load).catch(openHealthSettings)} />
          <Button label={`${HEALTH} öffnen`} onPress={openHealthSettings} />
        </View>
      ) : (
        <Steps rows={data.steps} today={today} />
      ))}
    </Page>
  );
}

const Section = ({ children, first }: { children: ReactNode; first?: boolean }) => {
  const p = usePalette();
  return <View style={{ borderTopWidth: first ? 0 : 1, borderColor: p.line, paddingTop: first ? 0 : 14, paddingBottom: 14 }}>{children}</View>;
};

const NotAllowed = ({ what }: { what: string }) => {
  const p = usePalette();
  return (
    <View style={{ gap: 4, alignItems: 'flex-start' }}>
      <Text color={p.soft}>{`${what} nicht freigegeben.`}</Text>
      <Button kind="text" color={p.markB} label={`In ${HEALTH} ändern`} onPress={openHealthSettings} style={{ paddingHorizontal: 0 }} />
    </View>
  );
};

const CHART = 120;

function Steps({ rows, today }: { rows: HealthData['steps']; today: string }) {
  const p = usePalette();
  if (!rows) return <Section first><Title size={26}>Schritte</Title><NotAllowed what="Schritte" /></Section>;
  const days = lastSevenDays(rows, today);
  const top = Math.max(STEP_TARGET.max * 1.1, ...days.map((d) => d.count));
  const y = (n: number) => (n / top) * CHART;
  return (
    <Section first>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Title size={26}>Schritte</Title>
        <Text color={p.soft}>{`Heute ${formatThousands(days[6].count)}`}</Text>
      </View>
      <View style={{ height: CHART, marginTop: 10 }}>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: y(STEP_TARGET.min), height: y(STEP_TARGET.max) - y(STEP_TARGET.min), backgroundColor: p.band }} />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end' }}>
          {days.map((d) => (
            <View key={d.date} accessible accessibilityLabel={`${weekdayLong(d.date)}, ${formatThousands(d.count)} Schritte`} style={{ flex: 1, height: CHART, justifyContent: 'flex-end', paddingHorizontal: 8 }}>
              <View style={{ height: y(d.count), borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: d.date === today ? p.markB : p.bar }} />
            </View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 4 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {days.map((d) => <Text key={d.date} size={14} color={p.soft} style={{ flex: 1, textAlign: 'center' }}>{weekdayShort(d.date)}</Text>)}
      </View>
      <Text size={15} color={p.soft} style={{ marginTop: 6 }}>{`Blaues Band: Ziel ${formatThousands(STEP_TARGET.min)} bis ${formatThousands(STEP_TARGET.max)}`}</Text>
    </Section>
  );
}

function Weight({ rows }: { rows: HealthData['weight'] }) {
  const p = usePalette();
  const trend = rows && weightTrend(rows);
  return (
    <Section>
      <Title size={26}>Körpergewicht</Title>
      {!rows ? <NotAllowed what="Gewicht" /> : !trend ? <Text color={p.soft}>In den letzten sieben Wochen wurde kein Gewicht eingetragen.</Text> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16, marginTop: 6 }}>
          {trend.days.length > 1 && <Line days={trend.days} color={p.markB} />}
          <View>
            <Text size={20} weight="semibold">{`${formatNumber(Math.round(trend.latest * 10) / 10)} kg`}</Text>
            {trend.days.length > 1 && (
              <Text size={14} color={p.soft}>{`${changeText(trend.change)} in ${duration(trend.since, trend.days[trend.days.length - 1].date)}`}</Text>
            )}
          </View>
        </View>
      )}
    </Section>
  );
}

const changeText = (kg: number) => (kg === 0 ? 'Unverändert' : `${kg > 0 ? '+' : '−'}${formatNumber(Math.abs(kg))} kg`);
const duration = (from: string, to: string) => {
  const days = Math.round((fromIsoDate(to).getTime() - fromIsoDate(from).getTime()) / 86400000);
  return days < 14 ? plural(days, 'Tag', 'Tagen') : `${Math.round(days / 7)} Wochen`;
};

function Line({ days, color }: { days: { date: string; kg: number }[]; color: string }) {
  const [w, h] = [200, 60];
  const time = days.map((d) => fromIsoDate(d.date).getTime());
  const kg = days.map((d) => d.kg);
  // At least 1 kg from top to bottom, so tiny changes do not look dramatic.
  const mid = (Math.max(...kg) + Math.min(...kg)) / 2;
  const span = Math.max(1, Math.max(...kg) - Math.min(...kg));
  const points = days.map((_, i) => [
    8 + ((time[i] - time[0]) / (time[time.length - 1] - time[0])) * (w - 16),
    h / 2 - ((kg[i] - mid) / span) * (h - 16),
  ]);
  const [x, y] = points[points.length - 1];
  return (
    <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} accessible={false}>
      <Polyline points={points.map((q) => q.join(',')).join(' ')} fill="none" stroke={color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={x} cy={y} r={5} fill={color} />
    </Svg>
  );
}

function Cardio({ sessions, today }: { sessions: HealthData['cardio']; today: string }) {
  const p = usePalette();
  const week = sessions && cardioThisWeek(sessions, today);
  return (
    <Section>
      <Title size={26}>Radfahren und Gehen</Title>
      {!week ? <NotAllowed what="Trainings" /> : (
        <View style={{ marginTop: 6, gap: 2 }}>
          <Text size={17} weight="semibold">{`${week.counted} von ${CARDIO_TARGET.sessions} Einheiten diese Woche`}</Text>
          {week.sessions.map((s, i) => (
            <Text key={i} color={p.soft}>{`${weekdayLong(s.date)}, ${s.minutes} Min. ${s.kind === 'cycling' ? 'Radfahren' : 'Gehen'}`}</Text>
          ))}
          <Text size={15} color={p.soft}>{`Gezählt ab ${CARDIO_TARGET.minMinutes} Minuten`}</Text>
        </View>
      )}
    </Section>
  );
}
