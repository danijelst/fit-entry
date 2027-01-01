import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState as NativeAppState, BackHandler, Keyboard, KeyboardAvoidingView, Pressable, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Repository } from './src/data/repository';
import { toIsoDate } from './src/domain/dates';
import { panel } from './src/domain/layout';
import { followDays, readReminder } from './src/domain/reminder';
import { nextOpen, nextSetIndex, setCount } from './src/domain/training';
import type { Day } from './src/domain/types';
import { runAutoBackup } from './src/native/autoBackup';
import { DatabaseError, deleteDatabase, openDatabase, type OpenFailure } from './src/native/database';
import { SILENT_MOTOR } from './src/native/device';
import { authenticate, canLock, setScreenPrivacy } from './src/native/deviceLock';
import { clearOutbox } from './src/native/files';
import { cancelRestAlert, scheduleRestAlert, setUpRestAlert } from './src/native/restAlert';
import { onReminderOpened, scheduleReminder } from './src/native/trainingReminder';
import { HealthScreen } from './src/screens/HealthScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { LockScreen, RecoveryScreen } from './src/screens/LockScreen';
import { PlanScreen } from './src/screens/PlanScreen';
import { RestScreen } from './src/screens/RestScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { CreateBackupSheet } from './src/screens/settingsSheets';
import { type StopwatchInfo, StopwatchScreen } from './src/screens/StopwatchScreen';
import { type RestInfo, WorkoutScreen } from './src/screens/WorkoutScreen';
import { AppContext, type AppState } from './src/ui/app';
import { LayoutContext, useArrangement, useLayout } from './src/ui/layout';
import { Sheet } from './src/ui/Sheet';
import { Rail, type Tab, TabBar } from './src/ui/TabBar';
import { Text } from './src/ui/Text';
import { LOCK_BG, PaletteContext, palettes, usePalette } from './src/ui/theme';

void SplashScreen.preventAutoHideAsync();
setUpRestAlert();

export default function App() {
  const scheme = useColorScheme();
  const [fontsLoaded] = useFonts({
    Barlow: require('@expo-google-fonts/barlow/400Regular/Barlow_400Regular.ttf'),
    'Barlow-Medium': require('@expo-google-fonts/barlow/500Medium/Barlow_500Medium.ttf'),
    'Barlow-SemiBold': require('@expo-google-fonts/barlow/600SemiBold/Barlow_600SemiBold.ttf'),
    'BarlowCondensed-Bold': require('@expo-google-fonts/barlow-condensed/700Bold/BarlowCondensed_700Bold.ttf'),
  });
  const [repo, setRepo] = useState<Repository | null>(null);
  const [failure, setFailure] = useState<OpenFailure | null>(null);

  const open = useCallback(async () => {
    try {
      const repository = new Repository(await openDatabase());
      repository.seed();
      setFailure(null);
      setRepo(repository);
    } catch (e) {
      setFailure(e instanceof DatabaseError ? e.reason : 'unreadable');
    }
  }, []);
  useEffect(() => {
    void open();
  }, [open]);

  const ready = fontsLoaded && (repo || failure);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <PaletteContext.Provider value={palettes[scheme === 'dark' ? 'dark' : 'light']}>
        {repo ? <LockGate repo={repo} /> : <RecoveryScreen reason={failure!} onRetry={() => void open()} onReset={() => { deleteDatabase(); void open(); }} />}
      </PaletteContext.Provider>
    </SafeAreaProvider>
  );
}

/** Keeps the content unmounted until the first unlock and covered while locked later. */
function LockGate({ repo }: { repo: Repository }) {
  const [on, setOn] = useState(repo.setting('app_lock') !== 'off');
  const [minutes, setMinutes] = useState(Number(repo.setting('lock_after_minutes') ?? 10));
  const [locked, setLocked] = useState<boolean | null>(null);
  const [opened, setOpened] = useState(false);
  const leftAt = useRef<number | null>(null);
  const asking = useRef(false);

  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try {
      // If the phone's own screen lock was removed, nobody could get in any more.
      if (!(await canLock()) || (await authenticate('Fit Entry entsperren'))) {
        setLocked(false);
        setOpened(true);
      }
    } finally {
      asking.current = false;
    }
  }, []);

  useEffect(() => {
    void (async () => {
      const active = on && (await canLock());
      setLocked(active);
      if (active) void unlock();
      else setOpened(true);
    })();
    // Only for the start of the app.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void canLock().then((can) => setScreenPrivacy(on && can)).catch(() => {});
  }, [on]);

  useEffect(() => {
    const sub = NativeAppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt.current ??= Date.now();
      if (state !== 'active') return;
      const away = leftAt.current == null ? 0 : Date.now() - leftAt.current;
      leftAt.current = null;
      if (!on || asking.current || away < minutes * 60000) return;
      void canLock().then((can) => {
        if (!can) return;
        setLocked(true);
        void unlock();
      });
    });
    return () => sub.remove();
  }, [on, minutes, unlock]);

  const change = (next: boolean, after: number) => {
    repo.setSetting('app_lock', next ? 'on' : 'off');
    repo.setSetting('lock_after_minutes', String(after));
    setOn(next);
    setMinutes(after);
  };

  return (
    <View style={{ flex: 1, backgroundColor: LOCK_BG }}>
      {opened && (
        <View style={{ flex: 1 }} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={!!locked}>
          <Main repo={repo} lockOn={on} lockMinutes={minutes} onLock={change} />
        </View>
      )}
      {locked && <LockScreen onUnlock={() => void unlock()} />}
    </View>
  );
}

const startingExercise = (repo: Repository, date: string, day: Day, today: string) => {
  const { items } = repo.session(date, day, today);
  const last = items.reduce((at, item, i) => (item.sets.length ? i : at), 0);
  return nextOpen(items, last)?.item ?? 0;
};

function Main({ repo, lockOn, lockMinutes, onLock }: {
  repo: Repository; lockOn: boolean; lockMinutes: number; onLock: (on: boolean, minutes: number) => void;
}) {
  const p = usePalette();
  const [today, setToday] = useState(() => toIsoDate(new Date()));
  const [, setRevision] = useState(0);
  const [tab, setTab] = useState<Tab>('training');
  const [settings, setSettings] = useState(false);
  const [workout, setWorkout] = useState(() => {
    const day = repo.suggestedDay(today);
    return { date: today, day, exercise: startingExercise(repo, today, day, today) };
  });
  const [rest, setRest] = useState<RestInfo | null>(null);
  const [watch, setWatch] = useState<StopwatchInfo | null>(null);
  const [sheet, setSheet] = useState<{ title: string; content: ReactNode; key: number } | null>(null);
  const [message, setMessage] = useState<{ text: string; undo?: () => void; key: number } | null>(null);
  const [snoozed, setSnoozed] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const lastChange = useRef(0);
  const nextKey = useRef(0);

  const changed = useCallback(() => {
    lastChange.current = Date.now();
    setRevision((r) => r + 1);
  }, []);
  const closeSheet = useCallback(() => {
    Keyboard.dismiss();
    setSheet(null);
  }, []);
  const select = useCallback(
    (date: string, day: Day) => setWorkout({ date, day, exercise: startingExercise(repo, date, day, today) }),
    [repo, today],
  );

  const app = useMemo<AppState>(
    () => ({
      repo, today, changed, closeSheet, day: workout.day,
      openWorkout: (date, day) => { select(date, day); setTab('training'); },
      openSheet: (title, content) => { Keyboard.dismiss(); setSheet({ title, content, key: nextKey.current++ }); },
      toast: (text, undo) => setMessage({ text, undo, key: nextKey.current++ }),
    }),
    [repo, today, changed, closeSheet, select, workout.day],
  );

  useEffect(() => clearOutbox(), []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 8000);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  // Left open overnight, the app starts a new workout. A workout past midnight goes on.
  useEffect(() => {
    const sub = NativeAppState.addEventListener('change', (state) => {
      const now = toIsoDate(new Date());
      if (state !== 'active' || now === today) return;
      if (Date.now() - lastChange.current < 4 * 3600 * 1000) return;
      setToday(now);
      if (workout.date !== today) return;
      const day = repo.suggestedDay(now);
      setWorkout({ date: now, day, exercise: startingExercise(repo, now, day, now) });
    });
    return () => sub.remove();
  }, [repo, today, workout.date]);

  // Training data only changes while the app is open, so leaving it is the moment to back up.
  // Opening it catches up on a backup that failed or that the system cut off.
  useEffect(() => {
    const run = (visible: boolean) => {
      const result = runAutoBackup(repo);
      if (result === 'skipped') return;
      setRevision((r) => r + 1);
      if (visible && result === 'failed') app.toast('Die automatische Sicherung ist fehlgeschlagen. Prüfe sie unter „Einstellungen“.');
    };
    run(true);
    const sub = NativeAppState.addEventListener('change', (state) => {
      if (state === 'active' || state === 'background') run(state === 'active');
    });
    return () => sub.remove();
    // `app` changes with every workout, but its toast always does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo]);

  // The chosen unit may be gone after a change of the units, an undo or a restored backup.
  const lost = !repo.days().some((d) => d.key === workout.day) && !repo.session(workout.date, workout.day, today).items.length;
  useEffect(() => {
    if (lost) select(today, repo.suggestedDay(today));
  }, [lost, repo, select, today]);

  // Also runs on every start, because Android drops the alarms of apps that were force stopped.
  const stored = repo.setting('reminder');
  const reminder = stored && JSON.stringify(followDays(readReminder(stored), repo.days()));
  useEffect(() => {
    if (reminder) scheduleReminder(JSON.parse(reminder)).catch(() => app.toast('Die Erinnerung konnte nicht gestellt werden.'));
    // `app` changes with every workout, but its toast always does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reminder]);

  // A reminder leads to the training, wherever the app was left.
  useEffect(() => onReminderOpened(() => {
    closeSheet();
    setSettings(false);
    setTab('training');
  }), [closeSheet]);

  const endRest = useCallback((timeUp = false) => {
    setRest(null);
    // On an iPad the notification is the only signal, so it must still arrive.
    if (timeUp && SILENT_MOTOR) return;
    void cancelRestAlert().catch(() => {});
  }, []);
  const startRest = useCallback((r: RestInfo) => {
    setRest(r);
    // The alert is extra. If it cannot be scheduled, the timer on the screen still runs.
    void cancelRestAlert().then(() => scheduleRestAlert(r.endsAt, r.next.name)).catch(() => {});
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sheet) closeSheet();
      else if (watch) setWatch(null);
      else if (rest) endRest();
      else if (settings) setSettings(false);
      else if (tab !== 'training') setTab('training');
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [sheet, watch, rest, settings, tab, closeSheet, endRest]);

  const unsaved = repo.workoutsSince(repo.setting('last_backup_at'));
  const layout = useArrangement(!settings);
  const { rail, system } = layout;
  const colored = system ? !!(rest || watch) : !settings && tab === 'training';
  const bar = settings ? rail && <Rail edge={rail.edge} /> : <TabBar tab={tab} day={workout.day} onTab={setTab} />;
  const items = rest ? repo.session(workout.date, workout.day, today).items : [];

  return (
    <AppContext.Provider value={app}>
      <LayoutContext.Provider value={layout}>
      <StatusBar style={colored ? 'light' : 'auto'} />
      <KeyboardAvoidingView behavior="padding" enabled={!sheet} style={{ flex: 1, backgroundColor: p.bg }}>
        <View style={{ flex: 1, flexDirection: rail?.edge === 'left' ? 'row-reverse' : rail ? 'row' : 'column' }}>
            <View style={{ flex: 1 }}>
              {settings ? <SettingsScreen onBack={() => setSettings(false)} lockOn={lockOn} lockMinutes={lockMinutes} onLock={onLock} /> : (
              <>
              {tab === 'training' && (
                <WorkoutScreen
                  date={workout.date} day={workout.day} current={workout.exercise} keyboard={keyboard && !sheet}
                  onCurrent={(exercise) => setWorkout((w) => ({ ...w, exercise }))} onSelect={select} onRest={startRest} onStopwatch={setWatch}
                  onSettings={() => setSettings(true)} backupDue={!snoozed && unsaved >= 10 ? unsaved : 0}
                  onBackup={(now) => (now ? app.openSheet('Sicherung erstellen', <CreateBackupSheet />) : setSnoozed(true))}
                />
              )}
              {tab === 'history' && <HistoryScreen />}
              {tab === 'plan' && <PlanScreen />}
              {tab === 'health' && <HealthScreen />}
              </>
              )}
            </View>
            {(rail || !(keyboard && !sheet)) && bar}
        </View>
      </KeyboardAvoidingView>
      {rest && (
        <RestScreen
          rest={rest} day={workout.day} current={workout.exercise} onEnd={endRest}
          onMore={() => startRest({ ...rest, endsAt: rest.endsAt + 30000 })}
          plates={items.map((i) => ({ label: `${i.exercise.name}, ${i.sets.length} von ${setCount(i)} Sätzen`, done: nextSetIndex(i) == null }))}
        />
      )}
      {watch && <StopwatchScreen watch={watch} day={workout.day} onEnd={() => setWatch(null)} />}
      {message && <Toast key={message.key} text={message.text} undo={message.undo} onClose={() => setMessage(null)} />}
      {sheet && <Sheet key={sheet.key} title={sheet.title} onClose={closeSheet}>{sheet.content}</Sheet>}
      </LayoutContext.Provider>
    </AppContext.Provider>
  );
}

/** At the top, so that it never covers the save button. Only its button takes touches, so the screen below stays usable. */
function Toast({ text, undo, onClose }: { text: string; undo?: () => void; onClose: () => void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { left, right } = panel(useLayout());
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingLeft: left + 12, paddingRight: right + 12, paddingTop: insets.top + 4 }]}>
      <View pointerEvents="box-none" accessibilityLiveRegion="polite" style={{ backgroundColor: p.text, borderRadius: 8, minHeight: 56, paddingLeft: 16, paddingRight: 6, flexDirection: 'row', alignItems: 'center' }}>
        <View pointerEvents="none" style={{ flex: 1, paddingVertical: 8 }}><Text color={p.bg}>{text}</Text></View>
        <Pressable
          accessibilityRole="button" onPress={() => { undo?.(); onClose(); }}
          style={{ minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' }}>
          <Text weight="semibold" color={p.bg}>{undo ? 'Rückgängig' : 'OK'}</Text>
        </Pressable>
      </View>
    </View>
  );
}
