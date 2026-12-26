import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ASPECT_PRESETS,
  DEFAULT_PHOTO_FRAME,
  aspectCss,
  clamp,
  frameObjectPosition,
  normalizeFrame,
  type PhotoAspect,
  type PhotoFrame,
} from '../lib/photoFrame';

type Props = {
  src: string;
  alt?: string;
  frame: PhotoFrame;
  onChange: (next: PhotoFrame) => void;
  /** Open crop UI controlled by parent (Crop button). */
  cropOpen?: boolean;
  onCropOpenChange?: (open: boolean) => void;
  className?: string;
};

/**
 * Framed photo surface: drag-to-pan when zoomed / aspect-cropped, with a Crop
 * modal for aspect presets + zoom. Framing is non-destructive metadata.
 */
export function MediaFrame({ src, alt = '', frame: rawFrame, onChange, cropOpen, onCropOpenChange, className = '' }: Props) {
  const frame = normalizeFrame(rawFrame);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [internalCrop, setInternalCrop] = useState(false);
  const cropVisible = cropOpen ?? internalCrop;
  const setCropVisible = (open: boolean) => {
    onCropOpenChange?.(open);
    if (cropOpen === undefined) setInternalCrop(open);
  };

  const canPan = frame.scale > 1.01 || frame.aspectRatio !== 'auto';

  const onPointerDown = (e: ReactPointerEvent) => {
    if (!canPan || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: frame.offsetX, oy: frame.offsetY };
    setDragging(true);
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    const sens = 0.12 / frame.scale;
    onChange({
      ...frame,
      offsetX: clamp(drag.current.ox + dx * sens, -50, 50),
      offsetY: clamp(drag.current.oy + dy * sens, -50, 50),
    });
  };

  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  const style: CSSProperties = {
    aspectRatio: aspectCss(frame.aspectRatio) ?? undefined,
    ['--mf-scale' as string]: String(frame.scale),
    ['--mf-pos' as string]: frameObjectPosition(frame),
  };

  return (
    <>
      <div
        ref={surfaceRef}
        className={`media-frame ${canPan ? 'can-pan' : ''} ${dragging ? 'is-dragging' : ''} ${className}`}
        style={style}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <img src={src} alt={alt} draggable={false} />
        {canPan && (
          <span className="media-frame-cue" aria-hidden="true">
            Drag to reposition
          </span>
        )}
      </div>

      <AnimatePresence>
        {cropVisible && (
          <CropModal
            src={src}
            frame={frame}
            onCancel={() => setCropVisible(false)}
            onSave={(next) => {
              onChange(next);
              setCropVisible(false);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function CropModal({
  src,
  frame,
  onSave,
  onCancel,
}: {
  src: string;
  frame: PhotoFrame;
  onSave: (next: PhotoFrame) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<PhotoFrame>(() => ({ ...frame }));
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const setAspect = (aspectRatio: PhotoAspect) => setDraft((d) => ({ ...d, aspectRatio }));

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: draft.offsetX, oy: draft.offsetY };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    const sens = 0.14 / draft.scale;
    setDraft((d) => ({
      ...d,
      offsetX: clamp(drag.current!.ox + dx * sens, -50, 50),
      offsetY: clamp(drag.current!.oy + dy * sens, -50, 50),
    }));
  };
  const endDrag = () => {
    drag.current = null;
  };

  const reset = useCallback(() => setDraft({ ...DEFAULT_PHOTO_FRAME, aspectRatio: draft.aspectRatio }), [draft.aspectRatio]);

  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCancel}>
      <motion.div
        className="modal crop-modal"
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0 }}>✂️ Crop &amp; frame</h2>
        <p className="muted" style={{ marginTop: -6, fontSize: 13 }}>
          Choose an aspect, zoom, then drag to reposition. Framing stays non-destructive.
        </p>

        <div
          className="crop-preview media-frame can-pan"
          style={{
            aspectRatio: aspectCss(draft.aspectRatio) ?? '16 / 9',
            ['--mf-scale' as string]: String(draft.scale),
            ['--mf-pos' as string]: frameObjectPosition(draft),
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <img src={src} alt="" draggable={false} />
          <span className="media-frame-cue" aria-hidden="true">
            Drag to reposition
          </span>
        </div>

        <div className="crop-aspects" role="radiogroup" aria-label="Aspect ratio">
          {ASPECT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={draft.aspectRatio === p.id}
              className={`crop-aspect ${draft.aspectRatio === p.id ? 'active' : ''}`}
              onClick={() => setAspect(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="crop-zoom">
          <label htmlFor="crop-zoom">Zoom</label>
          <input
            id="crop-zoom"
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={draft.scale}
            onChange={(e) => setDraft((d) => ({ ...d, scale: Number(e.target.value) }))}
          />
          <button type="button" className="btn btn-small" onClick={reset}>
            Reset
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onSave(draft)}>
            Save crop
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
