import { useCallback, useRef, useState } from 'react';
import { InfoTooltip } from '../../components/InfoTooltip';
import { Button, Input } from '../../components/ui';
import type { SleepRecord } from '../../api/settings';
import {
  hoursCoveredOnDate,
  hourLabel,
  recordTotalHours,
  selectionToSleep,
  sleepDurationHours,
} from './sleepStore';
import { useSleepRecords } from './useSleepRecords';

type Props = {
  dateKey: string;
};

/**
 * Compact 24h sleep tile line — click / drag to paint sleep hours.
 * Writes the shared sleep store (same source as timeline blocks).
 */
export function SleepTileLine({ dateKey }: Props) {
  const { get, setRecord } = useSleepRecords();
  const rec = get(dateKey);
  const covered = hoursCoveredOnDate(
    rec ?? { dateKey, startHour: 0, endHour: 0 },
    dateKey,
  );
  const drag = useRef<{ active: boolean; paint: boolean; seen: Set<number> } | null>(null);
  const [preview, setPreview] = useState<Set<number> | null>(null);

  const painted = preview ?? covered;

  const applyHours = useCallback(
    (hours: number[]) => {
      const next = selectionToSleep(dateKey, hours, rec);
      setRecord(dateKey, next && next.endHour === 0 && next.startHour === 0 ? null : next);
    },
    [dateKey, rec, setRecord],
  );

  const onPointerDown = (h: number, e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const paint = !covered.has(h);
    const seen = new Set<number>([h]);
    drag.current = { active: true, paint, seen };
    const base = new Set(covered);
    if (paint) base.add(h);
    else base.delete(h);
    setPreview(base);
  };

  const onPointerEnter = (h: number) => {
    if (!drag.current?.active) return;
    drag.current.seen.add(h);
    const base = new Set(covered);
    for (const x of drag.current.seen) {
      if (drag.current.paint) base.add(x);
      else base.delete(x);
    }
    setPreview(base);
  };

  const onPointerUp = () => {
    if (!drag.current?.active) return;
    const hours = [...(preview ?? covered)];
    drag.current = null;
    setPreview(null);
    applyHours(hours);
  };

  const total = rec ? recordTotalHours(rec) : 0;

  return (
    <div className="sleep-tile-wrap">
      <div className="sleep-tile-head">
        <h3 className="sleep-tile-title">
          Sleep tile line
          <InfoTooltip content="Click or drag across hours to mark sleep (overnight wraps 23→07). Edits sync with the timeline sleep block below." />
        </h3>
        <span className="sleep-tile-total tabular-nums">
          {total > 0 ? `${total.toFixed(1)}h` : '—'}
        </span>
        {rec && (
          <button type="button" className="ui-add-btn" onClick={() => setRecord(dateKey, null, 'Sleep cleared')}>
            Clear
          </button>
        )}
      </div>
      <div
        className="sleep-tile-line"
        role="group"
        aria-label="Sleep hours"
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        {Array.from({ length: 24 }, (_, h) => (
          <button
            key={h}
            type="button"
            className={`sleep-tile ${painted.has(h) ? 'on' : ''} ${h % 6 === 0 ? 'tick' : ''}`}
            aria-pressed={painted.has(h)}
            aria-label={`${hourLabel(h)} sleep`}
            onPointerDown={(e) => onPointerDown(h, e)}
            onPointerEnter={() => onPointerEnter(h)}
          >
            <span className="sleep-tile-label">{h % 3 === 0 ? hourLabel(h) : ''}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Timeline-style sleep editors (main + naps) bound to the same store as SleepTileLine.
 */
export function SleepTimelinePanel({ dateKey }: Props) {
  const { get, setRecord } = useSleepRecords();
  const rec = get(dateKey);

  const patch = (next: SleepRecord | null, msg?: string) => setRecord(dateKey, next, msg);

  const setMain = (startHour: number, endHour: number) => {
    if (startHour === endHour) {
      patch(rec?.naps?.length ? { dateKey, startHour: 0, endHour: 0, naps: rec.naps } : null);
      return;
    }
    patch({
      dateKey,
      startHour,
      endHour,
      naps: rec?.naps,
    });
  };

  return (
    <div className="sleep-timeline-panel">
      <div className="sleep-timeline-head">
        <h3 className="sleep-tile-title">
          Timeline sleep
          <InfoTooltip content="Set start/end hours (overnight allowed, e.g. 23 → 7). Changes update the tile line immediately." />
        </h3>
      </div>
      <div className="sleep-timeline-row">
        <label>
          <span>Asleep</span>
          <Input
            type="number"
            min={0}
            max={23}
            step={1}
            tabular
            value={rec ? Math.floor(rec.startHour) : ''}
            placeholder="23"
            aria-label="Sleep start hour"
            onChange={(e) => {
              const startHour = Number(e.target.value);
              if (Number.isNaN(startHour)) return;
              setMain(startHour, rec?.endHour ?? 7);
            }}
          />
        </label>
        <span className="muted">→</span>
        <label>
          <span>Wake</span>
          <Input
            type="number"
            min={0}
            max={24}
            step={1}
            tabular
            value={rec ? Math.ceil(rec.endHour) : ''}
            placeholder="7"
            aria-label="Sleep end hour"
            onChange={(e) => {
              const endHour = Number(e.target.value);
              if (Number.isNaN(endHour)) return;
              setMain(rec?.startHour ?? 23, endHour);
            }}
          />
        </label>
        {rec && (
          <span className="tabular-nums muted" style={{ fontSize: 13 }}>
            {sleepDurationHours(rec.startHour, rec.endHour).toFixed(1)}h main
          </span>
        )}
      </div>

      {(rec?.naps ?? []).map((nap) => (
        <div key={nap.id} className="sleep-timeline-row nap">
          <span className="muted" style={{ fontSize: 12 }}>Nap</span>
          <Input
            type="number"
            min={0}
            max={23}
            tabular
            value={Math.floor(nap.startHour)}
            aria-label="Nap start"
            onChange={(e) => {
              const startHour = Number(e.target.value);
              if (!rec || Number.isNaN(startHour)) return;
              patch({
                ...rec,
                naps: (rec.naps ?? []).map((n) => (n.id === nap.id ? { ...n, startHour } : n)),
              });
            }}
          />
          <span className="muted">→</span>
          <Input
            type="number"
            min={0}
            max={24}
            tabular
            value={Math.ceil(nap.endHour)}
            aria-label="Nap end"
            onChange={(e) => {
              const endHour = Number(e.target.value);
              if (!rec || Number.isNaN(endHour)) return;
              patch({
                ...rec,
                naps: (rec.naps ?? []).map((n) => (n.id === nap.id ? { ...n, endHour } : n)),
              });
            }}
          />
          <button
            type="button"
            className="ui-icon-btn danger"
            aria-label="Remove nap"
            onClick={() =>
              patch({
                dateKey,
                startHour: rec?.startHour ?? 0,
                endHour: rec?.endHour ?? 0,
                naps: (rec?.naps ?? []).filter((n) => n.id !== nap.id),
              })
            }
          >
            ✕
          </button>
        </div>
      ))}

      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          const base: SleepRecord = rec ?? { dateKey, startHour: 23, endHour: 7, naps: [] };
          const id =
            typeof crypto !== 'undefined' && 'randomUUID' in crypto
              ? crypto.randomUUID()
              : `nap_${Date.now()}`;
          patch({
            ...base,
            naps: [...(base.naps ?? []), { id, startHour: 14, endHour: 15 }],
          });
        }}
      >
        + Nap
      </Button>
    </div>
  );
}
