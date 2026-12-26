import type { CSSProperties } from 'react';

/**
 * Hand-drawn, Lucide-*style* stroke icons — zero dependencies (brief rule: reuse
 * the stack first, ask before adding anything heavy). Same visual grammar as
 * Lucide: 24px grid, `currentColor` strokes, round caps/joins, 1.8 weight.
 *
 * Usage: <Icon name="droplet" /> or <Icon name="sun" size={20} />
 * A user-customised emoji still wins where the app allows icon overrides
 * (nav horizon icons) — this set is the default visual language.
 */

export type IconName =
  | 'sun'
  | 'moon'
  | 'droplet'
  | 'steps'
  | 'book'
  | 'check'
  | 'check-circle'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-down'
  | 'plus'
  | 'close'
  | 'home'
  | 'calendar'
  | 'heart'
  | 'wallet'
  | 'journal'
  | 'more'
  | 'panel'
  | 'sparkles'
  | 'clock'
  | 'target'
  | 'mountain'
  | 'settings'
  | 'trash'
  | 'grip'
  | 'image'
  | 'shield'
  | 'cloud'
  | 'arrow-up'
  | 'arrow-down'
  | 'flag'
  | 'flame'
  | 'grid'
  | 'compass'
  | 'chart-bar'
  | 'chart-line'
  | 'pencil'
  | 'play'
  | 'pause'
  | 'search'
  | 'download'
  | 'upload'
  | 'refresh'
  | 'eye'
  | 'layers'
  | 'info'
  | 'bell';

/** Each entry: path `d` strings, or [cx, cy, r] circles. */
const SHAPES: Record<IconName, Array<string | [number, number, number]>> = {
  sun: [
    [12, 12, 4],
    'M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4',
  ],
  moon: ['M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z'],
  droplet: ['M12 2.7 6.3 8.4a8 8 0 1 0 11.4 0z', 'M9.4 14.6a2.8 2.8 0 0 0 2.4 2.7'],
  steps: [
    [13.2, 4.6, 1.7],
    'M12.4 8.2 9.6 10l1.1 3.4-2.6 2.4L7 21',
    'M12.4 8.2l2.9 1.7.9 3 2.4 1.6.9 4.5',
    'M10.7 13.4l3.6.6',
  ],
  book: [
    'M4 5.5A2.5 2.5 0 0 1 6.5 3H19v14H6.5A2.5 2.5 0 0 0 4 19.5z',
    'M4 19.5A2.5 2.5 0 0 1 6.5 17H19v4H6.5A2.5 2.5 0 0 1 4 19.5z',
  ],
  check: ['M4.5 12.5 9.5 17.5 19.5 6.5'],
  'check-circle': [[12, 12, 9], 'M8 12.3l2.7 2.7L16.2 9.4'],
  'chevron-left': ['M14.5 5.5 8 12l6.5 6.5'],
  'chevron-right': ['M9.5 5.5 16 12l-6.5 6.5'],
  'chevron-down': ['M5.5 9.5 12 16l6.5-6.5'],
  plus: ['M12 5.5v13M5.5 12h13'],
  close: ['M6 6l12 12M18 6L6 18'],
  home: [
    'M3.5 10.6 12 3.5l8.5 7.1',
    'M5.5 9.4V20a.5.5 0 0 0 .5.5h12a.5.5 0 0 0 .5-.5V9.4',
    'M9.7 20.5v-5.4a.6.6 0 0 1 .6-.6h3.4a.6.6 0 0 1 .6.6v5.4',
  ],
  calendar: [
    'M5 6.5A1.5 1.5 0 0 1 6.5 5h11A1.5 1.5 0 0 1 19 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5z',
    'M5 10h14M8.5 3.5v3M15.5 3.5v3',
  ],
  heart: [
    'M12 20s-7.5-4.6-7.5-9.6A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 7.5 3c0 5-7.5 9.6-7.5 9.6z',
  ],
  wallet: [
    'M4 8.5A2.5 2.5 0 0 1 6.5 6H17a2 2 0 0 1 2 2v1',
    'M4 8.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 8.5z',
    [16.5, 14, 1.1],
  ],
  journal: [
    'M6 4h11a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2z',
    'M6 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2',
    'M9.5 8.5h6M9.5 12h6',
  ],
  more: [[5.5, 12, 1.3], [12, 12, 1.3], [18.5, 12, 1.3]],
  panel: [
    'M5 5.5A.5.5 0 0 1 5.5 5h13a.5.5 0 0 1 .5.5v13a.5.5 0 0 1-.5.5h-13a.5.5 0 0 1-.5-.5z',
    'M9.5 5v14',
  ],
  sparkles: [
    'M12 3.5 13.6 8l4.4 1.6-4.4 1.6L12 15.6 10.4 11.2 6 9.6 10.4 8z',
    'M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
    'M5.5 3.5l.6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6z',
  ],
  clock: [[12, 12, 8.5], 'M12 7.4V12l3.2 2'],
  target: [[12, 12, 8.5], [12, 12, 4.6], [12, 12, 1.1]],
  mountain: ['M2.5 19.5 9 8.5l4 6 2.5-3.5 6 8.5z', 'M9 8.5l1.6 2.6'],
  settings: [
    [12, 12, 3],
    'M12 2.8v2.4M12 18.8v2.4M4.5 4.5l1.7 1.7M17.8 17.8l1.7 1.7M2.8 12h2.4M18.8 12h2.4M4.5 19.5l1.7-1.7M17.8 6.2l1.7-1.7',
  ],
  trash: ['M4.5 7h15M9.5 7V5.2a.7.7 0 0 1 .7-.7h3.6a.7.7 0 0 1 .7.7V7', 'M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12', 'M10.5 11v6M13.5 11v6'],
  grip: [[9.5, 6, 1.2], [14.5, 6, 1.2], [9.5, 12, 1.2], [14.5, 12, 1.2], [9.5, 18, 1.2], [14.5, 18, 1.2]],
  image: [
    'M4.5 6.5A1.5 1.5 0 0 1 6 5h12a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 18 19H6a1.5 1.5 0 0 1-1.5-1.5z',
    [9, 10, 1.6],
    'M4.8 17l4.6-4.6a1.4 1.4 0 0 1 2 0L16 17',
  ],
  shield: ['M12 3.2 5 5.8v5.4c0 4 2.9 7.6 7 9.6 4.1-2 7-5.6 7-9.6V5.8z', 'M8.8 12.1l2.3 2.3 4.1-4.4'],
  cloud: ['M7 18.5a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17.4 10a4.3 4.3 0 0 1 .6 8.5z', 'M12 16.4V10.6M9.6 12.8 12 10.4l2.4 2.4'],
  'arrow-up': ['M12 19V5.5M6 11.5 12 5.5l6 6'],
  'arrow-down': ['M12 5v13.5M6 12.5 12 18.5l6-6'],
  flag: ['M6 21V4', 'M6 4.8h11l-2.4 3.6L17 12H6'],
  flame: ['M12 21c3.6 0 6-2.4 6-5.6 0-4.4-4.4-5.6-4.4-9.4-2.2 1.4-3.2 3.6-3.2 5.4 0 1.2.6 2 .6 2.6 0 .8-.6 1.4-1.2 1.4-.8 0-1.4-.6-1.4-1.6C7 14 6 15.4 6 17.4 6 19.4 8.4 21 12 21z'],
  grid: ['M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z'],
  compass: [[12, 12, 8.5], 'M15.2 8.8 13.6 13.6 8.8 15.2 10.4 10.4z'],
  'chart-bar': ['M4.5 19.5h15', 'M7.5 19.5v-6M12 19.5V7.5M16.5 19.5v-9'],
  'chart-line': ['M4.5 19.5h15', 'M5.5 15.5 10 11l3.2 2.8L19 6.5'],
  pencil: ['M4.5 19.5h4L19.4 8.6a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4.5 15.5z', 'M14.5 5.5l4 4'],
  play: ['M8 5.5 18 12 8 18.5z'],
  pause: ['M9 5.5v13M15 5.5v13'],
  search: [[11, 11, 6.5], 'M15.8 15.8 20.5 20.5'],
  download: ['M12 4v11M7.5 10.5 12 15l4.5-4.5', 'M4.5 19.5h15'],
  upload: ['M12 15.5V4.5M7.5 9 12 4.5 16.5 9', 'M4.5 19.5h15'],
  refresh: ['M19.5 12a7.5 7.5 0 1 1-2.4-5.5', 'M19.7 4.5v4.2h-4.2'],
  eye: ['M2.8 12S6.5 5.8 12 5.8 21.2 12 21.2 12 17.5 18.2 12 18.2 2.8 12 2.8 12z', [12, 12, 2.8]],
  layers: ['M12 3.5 3.5 8 12 12.5 20.5 8z', 'M3.5 12.6 12 17.1l8.5-4.5', 'M3.5 16.9 12 21.4l8.5-4.5'],
  info: [[12, 12, 9], 'M12 11.2v5.2', [12, 7.8, 0.85]],
  bell: [
    'M6.2 16.5h11.6l-1.1-1.2V11a4.7 4.7 0 0 0-9.4 0v4.3z',
    'M10 16.5a2 2 0 0 0 4 0',
    'M12 4.2V5.5',
  ],
};

export interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
  style?: CSSProperties;
  /** Mirrors aria-hidden by default; pass a label when the icon is the only label. */
  title?: string;
}

export function Icon({ name, size = 18, strokeWidth = 1.8, className, style, title }: IconProps) {
  const shapes = SHAPES[name];
  if (!shapes) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ flex: '0 0 auto', display: 'block', ...style }}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      {shapes.map((shape, i) =>
        typeof shape === 'string' ? (
          <path key={i} d={shape} />
        ) : (
          <circle key={i} cx={shape[0]} cy={shape[1]} r={shape[2]} />
        ),
      )}
    </svg>
  );
}
