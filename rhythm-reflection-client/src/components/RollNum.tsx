import type { ReactNode } from 'react';

/**
 * A counter value that cross-fades + lifts vertically when it changes
 * (0 → 1) instead of swapping text instantly. The element is keyed by the
 * value, so React remounts it and the CSS `roll-in` animation replays.
 * `font-variant-numeric: tabular-nums` (tokens.css) keeps the width steady.
 */
export function RollNum({ value, className, children }: { value: number | string; className?: string; children: ReactNode }) {
  return (
    <span key={String(value)} className={`roll-num ${className ?? ''}`}>
      {children}
    </span>
  );
}
