import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { daysBetween, formatShort, formatTime } from '../domain/dates';
import { formatNumber } from '../domain/format';
import { type Beat, type Block, pulseLines } from '../domain/pulse';
import { axisTicks } from '../domain/stats';
import { Text } from './Text';
import { usePalette } from './theme';

const HEIGHT = 112;
const GUTTER = 44;
const PAD = 8;

/** One series over time. A tap selects the nearest day. Charts with the same `from` and `to` line up below each other. */
export function LineChart({ points, from, to, selected, onSelect, color, label }: {
  points: { date: string; value: number }[]; from: string; to: string; selected: string; onSelect: (date: string) => void; color: string; label: string;
}) {
  const p = usePalette();
  const [width, setWidth] = useState(0);
  const ticks = axisTicks(points.map((q) => q.value));
  const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
  const right = Math.max(PAD + 1, width - GUTTER - PAD);
  const x = (date: string) => (to === from ? right : PAD + (daysBetween(from, date) / daysBetween(from, to)) * (right - PAD));
  const y = (v: number) => PAD + (1 - (v - lo) / (hi - lo)) * (HEIGHT - 2 * PAD);
  const pick = (at: number) => onSelect(points.reduce((best, q) => (Math.abs(x(q.date) - at) < Math.abs(x(best.date) - at) ? q : best)).date);
  const at = points.findIndex((q) => q.date === selected);
  const step = (by: number) => onSelect(points[Math.min(points.length - 1, Math.max(0, (at < 0 ? points.length - 1 : at) + by))].date);
  return (
    <Pressable
      accessibilityRole="adjustable" accessibilityLabel={label} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={(e) => pick(e.nativeEvent.locationX)}>
      <View style={{ height: HEIGHT }} pointerEvents="none">
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            {ticks.map((t) => <Line key={t} x1={0} x2={width - GUTTER} y1={y(t)} y2={y(t)} stroke={p.line} strokeWidth={1} />)}
            <Line x1={x(selected)} x2={x(selected)} y1={PAD} y2={HEIGHT - PAD} stroke={p.soft} strokeWidth={1} />
            <Polyline points={points.map((q) => `${x(q.date)},${y(q.value)}`).join(' ')} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {points.length <= 20 && points.map((q) => <Circle key={q.date} cx={x(q.date)} cy={y(q.value)} r={4} fill={color} />)}
            {at >= 0 && <Circle cx={x(selected)} cy={y(points[at].value)} r={6} fill={color} stroke={p.bg} strokeWidth={2} />}
          </Svg>
        )}
        {ticks.map((t) => (
          <Text key={t} size={13} color={p.soft} maxFontSizeMultiplier={1.2} style={{ position: 'absolute', right: 0, width: GUTTER - 6, textAlign: 'right', top: y(t) - 9 }}>
            {formatNumber(t)}
          </Text>
        ))}
      </View>
    </Pressable>
  );
}

/** First and last day below the charts. */
export function TimeAxis({ from, to }: { from: string; to: string }) {
  const p = usePalette();
  const year = from.slice(0, 4) !== to.slice(0, 4);
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingRight: GUTTER }}>
      <Text size={13} color={p.soft}>{formatShort(from, year)}</Text>
      <Text size={13} color={p.soft}>{formatShort(to, year)}</Text>
    </View>
  );
}

const BARS = 96;

/** One bar per week. `target` draws a line across them. */
export function WeekBars({ weeks, target, selected, onSelect, color, describe }: {
  weeks: { start: string; value: number }[]; target?: number; selected: number; onSelect: (i: number) => void; color: string; describe: (i: number) => string;
}) {
  const p = usePalette();
  const max = Math.max(1, target ?? 0, ...weeks.map((w) => w.value));
  return (
    <View style={{ flexDirection: 'row' }}>
      {weeks.map((w, i) => (
        <Pressable
          key={w.start} onPress={() => onSelect(i)} accessibilityRole="button" accessibilityState={{ selected: i === selected }} accessibilityLabel={describe(i)}
          style={{ flex: 1 }}>
          <View style={{ height: BARS, justifyContent: 'flex-end', alignItems: 'center', borderBottomWidth: 1, borderColor: p.line }}>
            <View style={{ width: 22, height: (w.value / max) * BARS, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: i === selected ? color : p.bar }} />
          </View>
          <Text size={13} color={p.soft} maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ textAlign: 'center', marginTop: 4 }}>
            {(weeks.length - 1 - i) % 2 ? ' ' : formatShort(w.start)}
          </Text>
        </Pressable>
      ))}
      {target != null && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (1 - target / max) * BARS, height: 2, backgroundColor: p.text }} />}
    </View>
  );
}

const PULSE = 140;
const STRIP = 18;

/** Pulse during a workout. Shaded areas with numbers show which exercise was done when, a tap selects one. */
export function PulseChart({ beats, from, to, blocks, selected, onSelect, color, label }: {
  beats: Beat[]; from: number; to: number; blocks: (Block & { number: number })[]; selected: string | null;
  onSelect: (exerciseId: string) => void; color: string; label: string;
}) {
  const p = usePalette();
  const [width, setWidth] = useState(0);
  const lines = pulseLines(beats, from, to);
  const ticks = axisTicks(lines.flat().map((b) => b.bpm));
  const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
  const right = Math.max(1, width - GUTTER);
  const x = (at: number) => ((at - from) / (to - from)) * right;
  const y = (bpm: number) => STRIP + PAD + (1 - (bpm - lo) / (hi - lo)) * (PULSE - STRIP - 2 * PAD);
  const pick = (at: number) => {
    const hit = blocks.find((b) => at >= x(b.from) && at <= x(b.to));
    if (hit) onSelect(hit.exerciseId);
  };
  return (
    <View>
      <Pressable accessibilityRole="image" accessibilityLabel={label} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={(e) => pick(e.nativeEvent.locationX)}>
        <View style={{ height: PULSE }} pointerEvents="none">
          {width > 0 && (
            <Svg width={width} height={PULSE}>
              {blocks.map((b) => (
                <Rect
                  key={b.from} x={x(b.from) + 1} width={Math.max(1, x(b.to) - x(b.from) - 2)} y={0} height={PULSE} rx={4}
                  fill={b.exerciseId === selected ? p.band : p.field}
                />
              ))}
              {ticks.map((t) => <Line key={t} x1={0} x2={right} y1={y(t)} y2={y(t)} stroke={p.line} strokeWidth={1} />)}
              {lines.map((l) => l.length > 1
                ? <Polyline key={l[0].at} points={l.map((b) => `${x(b.at)},${y(b.bpm)}`).join(' ')} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                : <Circle key={l[0].at} cx={x(l[0].at)} cy={y(l[0].bpm)} r={4} fill={color} />)}
            </Svg>
          )}
          {width > 0 && blocks.filter((b) => x(b.to) - x(b.from) >= 14).map((b) => (
            <Text key={b.from} size={13} weight="semibold" maxFontSizeMultiplier={1.1} style={{ position: 'absolute', top: 1, left: x(b.from), width: x(b.to) - x(b.from), textAlign: 'center' }}>{b.number}</Text>
          ))}
          {ticks.map((t) => (
            <Text key={t} size={13} color={p.soft} maxFontSizeMultiplier={1.2} style={{ position: 'absolute', right: 0, width: GUTTER - 6, textAlign: 'right', top: y(t) - 9 }}>{formatNumber(t)}</Text>
          ))}
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingRight: GUTTER }}>
        <Text size={13} color={p.soft}>{formatTime(from)}</Text>
        <Text size={13} color={p.soft}>{formatTime(to)}</Text>
      </View>
    </View>
  );
}
