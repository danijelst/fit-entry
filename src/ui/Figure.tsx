import { useEffect, useState } from 'react';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { BOX, type Tone } from '../domain/drawing';
import { CYCLE, MOTIONS, phase } from '../domain/motion';
import type { Day } from '../domain/types';
import { useReduceMotion } from './Sheet';
import { markColor, usePalette } from './theme';

/** Shows the whole movement in one picture best. */
const STILL = 0.55;
const FRAME = 1000 / 30;

/** `repeat` is the number of repetitions to play. Afterwards, and with reduced motion, it stands still. */
export function Figure({ imageKey, day, width = 124, repeat = 0 }: { imageKey: string | null; day: Day; width?: number; repeat?: number }) {
  const p = usePalette();
  const motion = imageKey ? MOTIONS[imageKey] : undefined;
  const t = useMovement(repeat, motion?.lowersFirst);
  if (!motion) return null;
  const color: Record<Tone, string> = { body: p.text, head: p.text, muscle: markColor(p, day), gear: p.bar, weight: p.soft };
  return (
    <Svg width={width} height={(width * BOX.height) / BOX.width} viewBox={`0 0 ${BOX.width} ${BOX.height}`}>
      {motion.draw(t).map((s, i) =>
        'points' in s ? (
          <Polyline key={i} points={s.points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} fill="none" stroke={color[s.tone]} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <Circle key={i} cx={s.at[0]} cy={s.at[1]} r={s.r} stroke={color[s.tone]} strokeWidth={1.5} fill={s.tone === 'weight' ? p.line : color[s.tone]} />
        ),
      )}
    </Svg>
  );
}

function useMovement(repeat: number, lowersFirst?: boolean): number {
  const reduce = useReduceMotion();
  const play = repeat > 0 && !reduce;
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!play) return;
    let frame = 0;
    let shown = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      if (now - start >= repeat * CYCLE) return setT(0);
      if (now - shown >= FRAME - 2) {
        shown = now;
        setT(phase(now - start, lowersFirst));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [play, repeat, lowersFirst]);
  return play ? t : STILL;
}
