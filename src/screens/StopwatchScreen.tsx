import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bounds, gutter } from '../domain/layout';
import { formatClock } from '../domain/format';
import { elapsedSeconds } from '../domain/training';
import type { Day } from '../domain/types';
import { alertNow } from '../native/restAlert';
import { useArrangement } from '../ui/layout';
import { Text, Title } from '../ui/Text';
import { dayColor, usePalette } from '../ui/theme';

export interface StopwatchInfo {
  startedAt: number;
  name: string;
  detail: string;
  /** Seconds after which the phone vibrates. The time runs on. */
  goal: number;
  onStop: (seconds: number) => void;
}

const KEEP_AWAKE = 'stopwatch';

export function StopwatchScreen({ watch, day, onEnd }: { watch: StopwatchInfo; day: Day; onEnd: () => void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { startedAt, goal } = watch;
  const layout = useArrangement(false);
  const { left, right } = bounds(layout);
  const space = gutter(layout.content, 560);
  const [seconds, setSeconds] = useState(0);
  const clock = formatClock(seconds);
  // "0:45" is 1.75 times as wide as its font size, "10:00" 2.2 times.
  const size = Math.min(172, layout.height * 0.3, Math.floor((layout.content - 2 * space) / (clock.length > 4 ? 2.3 : 1.8)));

  // Time comes from the clock, not from counting ticks, like in the rest screen.
  useEffect(() => {
    let reached = false;
    const timer = setInterval(() => {
      const now = elapsedSeconds(startedAt, Date.now());
      setSeconds(now);
      if (reached || now < goal) return;
      reached = true;
      alertNow('Ziel geschafft');
    }, 100);
    return () => clearInterval(timer);
  }, [startedAt, goal]);

  // Nobody touches the phone during a plank. Without this the screen would go dark.
  useEffect(() => {
    const on = activateKeepAwakeAsync(KEEP_AWAKE).catch(() => {});
    return () => void on.then(() => deactivateKeepAwake(KEEP_AWAKE)).catch(() => {});
  }, []);

  const button = { flex: 1, minHeight: 60, borderRadius: 8, borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center', padding: 6 } as const;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: dayColor(p, day) }]}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingLeft: left + space, paddingRight: right + space, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }}>
        <Title color="#ffffff">{watch.name}</Title>
        <Text size={17} color="#ffffff" style={{ marginTop: 4 }}>{watch.detail}</Text>
        <View style={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 16 }}>
          <Text
            size={size} weight="display" color="#ffffff" maxFontSizeMultiplier={1} accessibilityRole="timer"
            accessibilityLabel={`${seconds} Sekunden`} style={{ fontVariant: ['tabular-nums'] }}>
            {clock}
          </Text>
          <Title size={32} color="#ffffff">{seconds < goal ? `Ziel ${formatClock(goal)}` : `Ziel ${formatClock(goal)} geschafft`}</Title>
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable accessibilityRole="button" onPress={onEnd} style={button}>
            <Text size={18} weight="semibold" color="#ffffff">Abbrechen</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button" accessibilityHint="Trägt die Zeit in den Satz ein"
            onPress={() => { watch.onStop(elapsedSeconds(startedAt, Date.now())); onEnd(); }} style={[button, { backgroundColor: '#ffffff' }]}>
            <Text size={18} weight="semibold" color="#17181c">Stopp</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
