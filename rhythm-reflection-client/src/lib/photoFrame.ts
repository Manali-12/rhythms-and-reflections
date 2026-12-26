/** Shared framing metadata for Photo of the day (and reusable MediaFrame). */

export type PhotoAspect = 'auto' | '16/9' | '4/3' | '1/1' | '21/9';

export type PhotoCropBox = {
  /** Normalized 0–1 rect inside the source image. */
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PhotoFrame = {
  /** Cover-style pan/zoom inside the display frame. */
  scale: number;
  offsetX: number; // percent, typically -50…50 relative to center
  offsetY: number;
  aspectRatio: PhotoAspect;
  /** Optional non-destructive crop region (normalized). */
  crop?: PhotoCropBox;
};

export const DEFAULT_PHOTO_FRAME: PhotoFrame = {
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  aspectRatio: 'auto',
};

export const ASPECT_PRESETS: { id: PhotoAspect; label: string; css: string | null }[] = [
  { id: 'auto', label: 'Free', css: null },
  { id: '16/9', label: '16:9', css: '16 / 9' },
  { id: '4/3', label: '4:3', css: '4 / 3' },
  { id: '1/1', label: '1:1', css: '1 / 1' },
  { id: '21/9', label: 'Wide', css: '21 / 9' },
];

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function normalizeFrame(raw: unknown): PhotoFrame {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PHOTO_FRAME };
  const f = raw as Partial<PhotoFrame>;
  return {
    scale: typeof f.scale === 'number' ? clamp(f.scale, 1, 3) : 1,
    offsetX: typeof f.offsetX === 'number' ? clamp(f.offsetX, -50, 50) : 0,
    offsetY: typeof f.offsetY === 'number' ? clamp(f.offsetY, -50, 50) : 0,
    aspectRatio: ASPECT_PRESETS.some((p) => p.id === f.aspectRatio) ? (f.aspectRatio as PhotoAspect) : 'auto',
    crop: f.crop && typeof f.crop === 'object'
      ? {
          x: clamp(Number(f.crop.x) || 0, 0, 1),
          y: clamp(Number(f.crop.y) || 0, 0, 1),
          width: clamp(Number(f.crop.width) || 1, 0.05, 1),
          height: clamp(Number(f.crop.height) || 1, 0.05, 1),
        }
      : undefined,
  };
}

/** CSS object-position derived from pan offsets (50% = centered). */
export function frameObjectPosition(frame: PhotoFrame): string {
  const x = clamp(50 + frame.offsetX, 0, 100);
  const y = clamp(50 + frame.offsetY, 0, 100);
  return `${x}% ${y}%`;
}

export function aspectCss(aspect: PhotoAspect): string | undefined {
  return ASPECT_PRESETS.find((p) => p.id === aspect)?.css ?? undefined;
}
