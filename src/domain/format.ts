import type { LoggedSet, Targets, Unit } from './types';

const NBSP = '\u00a0';

export const formatNumber = (n: number) => String(n).replace('.', ',');
/** "+2,5", "−3", "±0" */
export const formatChange = (n: number) => (n === 0 ? '±0' : `${n > 0 ? '+' : '−'}${formatNumber(Math.abs(n))}`);
export const formatThousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
export const unitLabel = (unit: Unit) => (unit === 'seconds' ? 's' : 'Wdh.');

export const formatTargets = (t: Targets, unit: Unit) =>
  `${t.sets} × ${t.min === t.max ? t.min : `${t.min}–${t.max}`} ${unitLabel(unit)}`;

/** "60 kg × 9", "12 Wdh.", "45 s" */
export function formatSet(s: Pick<LoggedSet, 'weightKg' | 'value'>, unit: Unit): string {
  const parts: string[] = [];
  if (s.weightKg != null) parts.push(`${formatNumber(s.weightKg)}${NBSP}kg`);
  if (s.value != null) {
    const suffix = unit === 'seconds' ? `${NBSP}s` : s.weightKg != null ? '' : `${NBSP}Wdh.`;
    parts.push(`${s.weightKg != null ? `×${NBSP}` : ''}${s.value}${suffix}`);
  }
  return parts.join(NBSP);
}

export const formatSets = (sets: LoggedSet[], unit: Unit) => sets.map((s) => formatSet(s, unit)).join(', ');

/** Equal sets only once: "60 kg × 8 in allen 3 Sätzen". */
export function formatGoal(sets: LoggedSet[], unit: Unit): string {
  const each = new Set(sets.map((s) => formatSet(s, unit)));
  return each.size === 1 && sets.length > 1 ? `${[...each][0]} in ${sets.length === 2 ? 'beiden' : `allen ${sets.length}`} Sätzen` : formatSets(sets, unit);
}

export const formatClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
