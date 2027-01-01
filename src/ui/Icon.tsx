import Svg, { Circle, Path, Rect } from 'react-native-svg';

const PATHS = {
  training: 'M2 12h20M6 6v12M9.5 8v8M18 6v12M14.5 8v8',
  history: 'M4 20V11M10 20V5M16 20v-7M21 20H3',
  plan: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  health: 'M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20z',
  settings: 'M3 7h9M18 7h3M3 17h3M12 17h9',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  swap: 'M4 9h15M15 5l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  handle: 'M5 9h14M5 15h14',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z',
  stopwatch: 'M12 10v4M9.5 2.5h5M12 2.5V6M18.5 6.5l1.5 1.5',
  lock: 'M8 11V8a4 4 0 0 1 8 0v3',
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, color, size = 24, width = 2 }: { name: IconName; color: string; size?: number; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      <Path d={PATHS[name]} />
      {name === 'settings' && <Circle cx={15} cy={7} r={3} />}
      {name === 'settings' && <Circle cx={9} cy={17} r={3} />}
      {name === 'stopwatch' && <Circle cx={12} cy={14} r={8} />}
      {name === 'lock' && <Rect x={5} y={11} width={14} height={9} rx={2} />}
    </Svg>
  );
}
