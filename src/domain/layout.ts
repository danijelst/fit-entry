export type Edge = 'left' | 'right';

export interface Layout {
  width: number;
  height: number;
  /** Where the tabs stand as a vertical bar, and how wide it is. Null means a bar at the bottom. */
  rail: { edge: Edge; width: number } | null;
  /** The system put its status bar and camera into that bar, as on iPhone Duo. */
  system: boolean;
  /** Width of the part beside the bar, without what the system covers at the sides. */
  content: number;
  /** Space the system covers on each side of the content. Not part of the bar. */
  side: { left: number; right: number };
  /** Widths of two columns. In a high window they meet in its middle, where a folding screen has its hinge. */
  columns: [number, number] | null;
  /** So low that headers have to save height. */
  short: boolean;
}

export const RAIL = 84;
/** Text and bars get hard to read beyond this. */
export const READABLE = 720;
const SHORT = 560;
const MIN_COLUMN = 270;

/** Goes by the space there is, never by the kind of device. */
export function arrange({ width, height, insets, bar, tabs }: {
  width: number; height: number; insets: { left: number; right: number }; bar: Edge | null; tabs: boolean;
}): Layout {
  const wide = width > height && (width >= 900 || height < SHORT);
  const edge = bar ?? (tabs && wide ? 'left' : null);
  const rail = edge && { edge, width: Math.max(RAIL, insets[edge]) };
  const side = { left: rail?.edge === 'left' ? 0 : insets.left, right: rail?.edge === 'right' ? 0 : insets.right };
  const start = side.left + (rail?.edge === 'left' ? rail.width : 0);
  const end = side.right + (rail?.edge === 'right' ? rail.width : 0);
  const content = width - start - end;
  const short = height < SHORT;
  // A low window has no hinge in its middle and needs the width, so there both columns are equal.
  const columns: [number, number] = short ? [content / 2, content / 2] : [width / 2 - start, width / 2 - end];
  return { width, height, rail, system: !!bar, content, side, columns: Math.min(...columns) >= MIN_COLUMN ? columns : null, short };
}

/** Left and right padding that keeps a single column readable and centred. */
export const gutter = (content: number, max = READABLE, min = 20) => Math.max(min, (content - max) / 2);

/** What the bar and the system take from both sides of the window. */
export const bounds = ({ side, rail }: Layout) => ({
  left: side.left + (rail?.edge === 'left' ? rail.width : 0),
  right: side.right + (rail?.edge === 'right' ? rail.width : 0),
});

/** Where a sheet or message stands. On a folding screen it stays on one side of the hinge. */
export function panel(layout: Layout, max = 640): { left: number; right: number } {
  const { width, rail, system, columns, short } = layout;
  const { left, right } = bounds(layout);
  if (system && columns && !short) return rail?.edge === 'left' ? { left, right: width / 2 } : { left: width / 2, right };
  const extra = Math.max(0, (width - left - right - max) / 2);
  return { left: left + extra, right: right + extra };
}
