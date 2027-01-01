import { useEffect, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { BODIES, type Body, CLOSE_UPS, HEAD, type Side, type Target, TARGETS, VIEW } from '../domain/body';
import { partNames, shortName } from '../domain/catalog';
import type { BodyPart, Day } from '../domain/types';
import { useApp } from './app';
import { useReduceMotion } from './Sheet';
import { Text } from './Text';
import { markColor, usePalette } from './theme';

const SIDES: { side: Side; label: string }[] = [{ side: 'front', label: 'Vorn' }, { side: 'back', label: 'Hinten' }];
const ZOOM_MS = 450;

/** The visible part of the drawing: its middle and its height. The width follows from the shape of the view. */
interface Frame { x: number; y: number; h: number }

/** How strongly a zone is coloured, from barely to fully. */
export const shade = (level: number) => 0.25 + 0.75 * level;

/** Front and back of a body. `main` is marked strongly, `also` lightly. Tapping it names the body parts there. */
export function BodyMap({ main, also = [], levels, day, height, onPress, hint, closeUp: group = null }: {
  main: BodyPart[]; also?: BodyPart[]; day: Day;
  /** Instead of `main` and `also`: how much each part is trained, from 0 to 1. */
  levels?: Partial<Record<BodyPart, number>>;
  height: number; onPress: (parts: BodyPart[]) => void;
  /** What a tap does. Without it, zones can be switched on and off. */
  hint?: string;
  /** Moves in on one group of parts. */
  closeUp?: BodyPart[] | null;
}) {
  const p = usePalette();
  const body: Body = useApp().repo.setting('body') === 'female' ? 'female' : 'male';
  const { outline, zones, hair } = BODIES[body];
  const closeUp = (group && CLOSE_UPS[body].find((c) => c.parts[0] === group[0])) ?? null;
  const screen = useWindowDimensions().width;
  const [width, setWidth] = useState(screen - 40);

  const aspect = width / height;
  const whole = Math.max(VIEW.height, (VIEW.width * 2 - 12) / aspect);
  const middle = (side: Side) => (side === 'front' ? -1 : 1) * Math.min(86, (whole * aspect) / 4);
  const goal: Frame = closeUp
    ? {
      x: closeUp.side === 'both' ? 0 : middle(closeUp.side) + closeUp.center[0], y: closeUp.center[1],
      h: Math.max(closeUp.size[1], (closeUp.side === 'both' ? 2 * (middle('back') - closeUp.size[0]) : closeUp.size[0]) / aspect),
    }
    : { x: 0, y: VIEW.height / 2, h: whole };
  const { frame, still } = useZoom(goal);
  const scale = height / frame.h;
  const left = frame.x - (frame.h * aspect) / 2;
  const top = frame.y - frame.h / 2;

  const named = new Set<string>();
  const targets: { side: Side; target: Target }[] = closeUp
    ? closeUp.targets.map((target) => ({ side: target.side, target }))
    : SIDES.flatMap(({ side }) => TARGETS[side].map((target) => ({ side, target })));
  return (
    <View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height, overflow: 'hidden' }}>
        <Svg width={width} height={height} viewBox={`${left} ${top} ${frame.h * aspect} ${frame.h}`}>
          {SIDES.map(({ side }) => (
            <G key={side} transform={`translate(${middle(side)} 0)`}>
              <Ellipse cx={0} cy={HEAD.cy} rx={HEAD.rx} ry={HEAD.ry} fill={p.line} />
              {[1, -1].map((half) => (
                <G key={half} transform={`scale(${half} 1)`}>
                  {outline.map((d, i) => <Path key={i} d={d} fill={p.line} />)}
                  {hair && <Path d={hair[side]} fill={p.bar} />}
                </G>
              ))}
              {[1, -1].map((half) => (
                <G key={half} transform={`scale(${half} 1)`}>
                  {zones[side].map((z) => {
                    const level = levels?.[z.part];
                    if (level) return <Path key={z.part} d={z.path} fill={markColor(p, day)} fillOpacity={shade(level)} />;
                    const on = main.includes(z.part) || also.includes(z.part);
                    return <Path key={z.part} d={z.path} fill={on ? markColor(p, day) : p.bar} fillOpacity={main.includes(z.part) ? 1 : on ? 0.45 : 0.4} />;
                  })}
                </G>
              ))}
            </G>
          ))}
        </Svg>
        {still && targets.flatMap(({ side, target: { parts, hit: [x1, y1, x2, y2] } }) => {
          const name = partNames(parts);
          // One target for screen readers per body part, although it can be tapped in up to four places.
          const first = !named.has(name);
          named.add(name);
          // Zones at the middle are one target across both halves.
          const [leftHalf, rightHalf] = [[-x2, -x1], [x1, x2]];
          // A close-up of an arm shows only one of them.
          const spans = x1 === 0 ? [[-x2, x2]] : closeUp?.side === 'both' ? [side === 'front' ? rightHalf : leftHalf] : closeUp?.center[0] ? [rightHalf] : [leftHalf, rightHalf];
          const on = parts.some((k) => main.includes(k));
          return spans.map(([from, to], i) => (
            <Pressable
              key={`${side}${name}${i}`} onPress={() => onPress(parts)} accessible={first && i === 0} importantForAccessibility={first && i === 0 ? 'yes' : 'no-hide-descendants'}
              accessibilityRole={hint ? 'button' : 'checkbox'} accessibilityLabel={name} accessibilityHint={hint}
              accessibilityState={hint ? undefined : { checked: on }}
              style={{
                position: 'absolute', left: (middle(side) + from - left) * scale, top: (y1 - top) * scale, width: (to - from) * scale, height: (y2 - y1) * scale,
                alignItems: 'center', justifyContent: 'center',
              }}>
              {closeUp && (
                <View style={{ borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: p.bg }}>
                  <Text size={15} weight="semibold" color={on ? markColor(p, day) : p.text} maxFontSizeMultiplier={1.2}>{shortName(parts[0])}</Text>
                </View>
              )}
            </Pressable>
          ));
        })}
      </View>
      <View style={{ height: closeUp ? 4 : 22 }}>
        {!closeUp && still && SIDES.map(({ side, label }) => (
          <Text key={side} size={14} color={p.soft} style={{ position: 'absolute', width: 80, textAlign: 'center', left: (middle(side) - left) * scale - 40 }}>{label}</Text>
        ))}
      </View>
    </View>
  );
}

/** Glides to a new frame. The drawing is painted anew at every step, so it stays sharp. */
function useZoom(goal: Frame): { frame: Frame; still: boolean } {
  const reduce = useReduceMotion();
  const [state, setState] = useState({ frame: goal, goal });
  const now = useRef(goal);
  now.current = state.frame;
  const { x, y, h } = goal;
  useEffect(() => {
    const to = { x, y, h };
    const from = now.current;
    if (from.x === x && from.y === y && from.h === h) return;
    if (reduce) return setState({ frame: to, goal: to });
    let id = 0;
    let start: number | null = null;
    const tick = (time: number) => {
      start ??= time;
      const t = Math.min(1, (time - start) / ZOOM_MS);
      if (t === 1) return setState({ frame: to, goal: to });
      const e = (1 - Math.cos(Math.PI * t)) / 2;
      // Equal steps in magnification look even. The middle moves along with it.
      const size = from.h * (h / from.h) ** e;
      const way = from.h === h ? e : (from.h - size) / (from.h - h);
      setState({ frame: { x: from.x + (x - from.x) * way, y: from.y + (y - from.y) * way, h: size }, goal: from });
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [x, y, h, reduce]);
  return { frame: state.frame, still: state.frame.x === x && state.frame.y === y && state.frame.h === h };
}
