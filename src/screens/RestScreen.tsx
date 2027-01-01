import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bounds, gutter } from '../domain/layout';
import { formatClock } from '../domain/format';
import type { Day } from '../domain/types';
import { SILENT_MOTOR } from '../native/device';
import { alertNow } from '../native/restAlert';
import { Barbell, type Plate } from '../ui/Barbell';
import { Icon } from '../ui/Icon';
import { useArrangement } from '../ui/layout';
import { Text, Title } from '../ui/Text';
import { dayColor, usePalette } from '../ui/theme';
import type { RestInfo } from './WorkoutScreen';

export function RestScreen({ rest, day, plates, current, onMore, onEnd }: {
  rest: RestInfo; day: Day; plates: Plate[]; current: number; onMore: () => void; onEnd: (timeUp?: boolean) => void;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(Date.now());
  const end = useRef(onEnd);
  end.current = onEnd;

  // Time comes from the clock, not from counting ticks, so a sleeping phone does not slow it down.
  useEffect(() => {
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= rest.endsAt) {
        clearInterval(timer);
        // After a long absence the notification has already alerted.
        if (t - rest.endsAt < 2000 && !SILENT_MOTOR) alertNow('Pause vorbei');
        end.current(true);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [rest.endsAt]);

  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const button = { flex: 1, minHeight: 60, borderRadius: 8, borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center', padding: 6 } as const;
  const layout = useArrangement(false);
  const { left: start, right: stop } = bounds(layout);
  const { columns, short } = layout;
  const space = columns ? 20 : gutter(layout.content, 560);
  // "1:30" is about 1.8 times as wide as its font size.
  const size = Math.min(172, layout.height * 0.3, ((columns ? columns[0] : layout.content) - 2 * space) / 1.8);

  const head = (
    <>
      <Title color="#ffffff">Pause</Title>
      <Text size={17} color="#ffffff" style={{ marginTop: 4 }}>{rest.summary}</Text>
      {rest.record && (
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={rest.record} style={{ flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 8, marginTop: 14, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#ffffff' }}>
          <Icon name="star" size={22} color={dayColor(p, day)} />
          <Text size={18} weight="semibold" color="#17181c" style={{ flexShrink: 1 }}>{rest.record}</Text>
        </View>
      )}
    </>
  );
  const clock = (
    <Text
      size={size} weight="display" color="#ffffff" maxFontSizeMultiplier={1} accessibilityRole="timer"
      accessibilityLabel={`Noch ${left} Sekunden Pause`} style={{ fontVariant: ['tabular-nums'], marginBottom: 12 }}>
      {formatClock(left)}
    </Text>
  );
  const upcoming = (
    <>
      <View style={{ marginHorizontal: columns ? 0 : -space }}><Barbell plates={plates} current={current} height={short ? 62 : undefined} /></View>
      <View style={{ marginTop: short ? 12 : 28 }}>
        <Text color="#ffffff">Als Nächstes</Text>
        <Title size={32} color="#ffffff">{rest.next.name}</Title>
        <Text size={17} color="#ffffff" style={{ marginTop: 4 }}>{rest.next.detail}</Text>
      </View>
    </>
  );
  const buttons = (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Pressable accessibilityRole="button" onPress={onMore} style={button}>
        <Text size={18} weight="semibold" color="#ffffff" style={{ textAlign: 'center' }}>30 s länger</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => onEnd()} style={[button, { backgroundColor: '#ffffff' }]}>
        <Text size={18} weight="semibold" color="#17181c" style={{ textAlign: 'center' }}>Pause beenden</Text>
      </Pressable>
    </View>
  );
  const middle = { flexGrow: 1, justifyContent: 'center', paddingVertical: 16 } as const;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: dayColor(p, day) }]}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, flexDirection: columns ? 'row' : 'column', paddingLeft: start, paddingRight: stop, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }}>
        {columns ? (
          <>
            <View style={{ width: columns[0], paddingHorizontal: space }}>{head}<View style={middle}>{clock}</View></View>
            <View style={{ width: columns[1], paddingHorizontal: space }}><View style={middle}>{upcoming}</View>{buttons}</View>
          </>
        ) : (
          <View style={{ flexGrow: 1, paddingHorizontal: space }}>{head}<View style={middle}>{clock}{upcoming}</View>{buttons}</View>
        )}
      </ScrollView>
    </View>
  );
}
