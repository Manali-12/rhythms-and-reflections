import { InfoTooltip } from '../../components/InfoTooltip';
import { useMemo, useState, type CSSProperties, type DragEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import { EmojiPicker } from '../../components/EmojiPicker';
import { SectionTabs } from '../../components/SectionTabs';
import { Icon } from '../../components/Icon';
import {
  useSaveSetting,
  useSettings,
  type BlockWallData,
  type WallBlockType,
  type WallPlacement,
  type WallShape,
} from '../../api/settings';
import { todayISO } from '../../api/dates';

type WallHorizon = 'day' | 'week' | 'month' | 'year';

const WALL_HORIZONS = [
  { id: 'day' as const, icon: <Icon name="sun" size={14} strokeWidth={2.2} />, label: 'Day' },
  { id: 'week' as const, icon: <Icon name="calendar" size={14} strokeWidth={2.2} />, label: 'Week' },
  { id: 'month' as const, icon: <Icon name="grid" size={14} strokeWidth={2.2} />, label: 'Month' },
  { id: 'year' as const, icon: <Icon name="compass" size={14} strokeWidth={2.2} />, label: 'Year' },
];

function newId(prefix: string) {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const COLS = 10;
const ROWS = 14;

/** Cell offsets [dc, dr] from origin — row grows upward from the floor. */
const SHAPE_CELLS: Record<string, [number, number][]> = {
  bar: [[0, 0], [1, 0], [2, 0], [3, 0]],
  square: [[0, 0], [1, 0], [0, 1], [1, 1]],
  T: [[0, 0], [1, 0], [2, 0], [1, 1]],
  L: [[0, 0], [0, 1], [0, 2], [1, 2]],
  J: [[1, 0], [1, 1], [1, 2], [0, 2]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
  corner: [[0, 0], [1, 0], [0, 1]],
  /* legacy → map */
  brick: [[0, 0], [1, 0]],
  tall: [[0, 0], [0, 1], [0, 2]],
  wide: [[0, 0], [1, 0], [2, 0]],
  round: [[0, 0], [1, 0], [0, 1], [1, 1]],
};

const SHAPES: { id: WallShape; label: string }[] = [
  { id: 'bar', label: 'Bar (I)' },
  { id: 'square', label: 'Square (O)' },
  { id: 'T', label: 'T' },
  { id: 'L', label: 'L' },
  { id: 'J', label: 'J' },
  { id: 'S', label: 'S' },
  { id: 'Z', label: 'Z' },
  { id: 'corner', label: 'Corner' },
];

const STARTER_TYPES: WallBlockType[] = [
  { id: 'sports', label: 'Sports', emoji: '🏃', defaultEmoji: '🏃', color: '#3eb89f', shape: 'L' },
  { id: 'singing', label: 'Singing', emoji: '🎤', defaultEmoji: '🎤', color: '#d478b8', shape: 'T' },
  { id: 'cooking', label: 'Cooking', emoji: '🍳', defaultEmoji: '🍳', color: '#e8735a', shape: 'S' },
  { id: 'reading', label: 'Reading', emoji: '📚', defaultEmoji: '📚', color: '#5b8def', shape: 'bar' },
  { id: 'art', label: 'Art / Creative', emoji: '🎨', defaultEmoji: '🎨', color: '#8b6fd6', shape: 'square' },
  { id: 'walks', label: 'Walks', emoji: '🚶', defaultEmoji: '🚶', color: '#d9a441', shape: 'corner' },
];

const COLORS = ['#3eb89f', '#5b8def', '#d9a441', '#e8735a', '#8b6fd6', '#d478b8', '#6b8f71', '#4a9fe0'];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const EMPTY: BlockWallData = { types: STARTER_TYPES, placements: [], version: 1 };

function normalizeShape(shape: WallShape): keyof typeof SHAPE_CELLS {
  if (shape in SHAPE_CELLS) return shape as keyof typeof SHAPE_CELLS;
  return 'corner';
}

function ensureTypes(data?: BlockWallData | null): BlockWallData {
  if (!data) return EMPTY;
  const types = (data.types?.length ? data.types : STARTER_TYPES).map((t) => ({
    ...t,
    shape: normalizeShape(t.shape) as WallShape,
    defaultEmoji: t.defaultEmoji || t.emoji,
  }));
  return { types, placements: data.placements ?? [], version: data.version ?? 1 };
}

function mondayOf(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
}

function addDaysISO(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function cellsFor(type: WallBlockType, col: number, row: number): { c: number; r: number }[] {
  return SHAPE_CELLS[normalizeShape(type.shape)].map(([dc, dr]) => ({ c: col + dc, r: row + dr }));
}

function occupies(
  placements: WallPlacement[],
  types: Map<string, WallBlockType>,
  date: string,
  excludeId?: string,
): Set<string> {
  const set = new Set<string>();
  for (const p of placements) {
    if (p.date !== date || p.id === excludeId) continue;
    const t = types.get(p.typeId);
    if (!t || p.col == null || p.row == null) continue;
    for (const cell of cellsFor(t, p.col, p.row)) {
      set.add(`${cell.c},${cell.r}`);
    }
  }
  return set;
}

function fits(
  type: WallBlockType,
  col: number,
  row: number,
  occupied: Set<string>,
): boolean {
  const cells = cellsFor(type, col, row);
  return cells.every(({ c, r }) => c >= 0 && c < COLS && r >= 0 && r < ROWS && !occupied.has(`${c},${r}`));
}

/** Drop with gravity: lowest row at the given column where the piece fits. */
function dropRow(type: WallBlockType, col: number, occupied: Set<string>): number | null {
  let best: number | null = null;
  for (let row = 0; row < ROWS; row++) {
    if (fits(type, col, row, occupied)) best = row;
    else if (best != null) break;
  }
  return best;
}

/** Migrate legacy placements (no col/row) into a bottom-left stack. */
function migratePlacements(data: BlockWallData): WallPlacement[] {
  const types = new Map(data.types.map((t) => [t.id, t]));
  const byDate = new Map<string, WallPlacement[]>();
  for (const p of data.placements) {
    const list = byDate.get(p.date) ?? [];
    list.push(p);
    byDate.set(p.date, list);
  }
  const out: WallPlacement[] = [];
  for (const [, list] of byDate) {
    const sorted = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    let occupied = new Set<string>();
    for (const p of sorted) {
      if (p.col != null && p.row != null) {
        out.push(p);
        const t = types.get(p.typeId);
        if (t) {
          for (const cell of cellsFor(t, p.col, p.row)) occupied.add(`${cell.c},${cell.r}`);
        }
        continue;
      }
      const t = types.get(p.typeId);
      if (!t) {
        out.push(p);
        continue;
      }
      let placed = false;
      for (let col = 0; col < COLS && !placed; col++) {
        const row = dropRow(t, col, occupied);
        if (row != null) {
          out.push({ ...p, col, row });
          for (const cell of cellsFor(t, col, row)) occupied.add(`${cell.c},${cell.r}`);
          placed = true;
        }
      }
      if (!placed) out.push({ ...p, col: 0, row: 0 });
    }
  }
  return out;
}

export function BlockWall() {
  const { data: settings } = useSettings();
  const save = useSaveSetting();
  const reduceMotion = useReducedMotion();
  const data = useMemo(() => {
    const raw = ensureTypes(settings?.blockWall);
    return { ...raw, placements: migratePlacements(raw) };
  }, [settings?.blockWall]);
  const [date, setDate] = useState(todayISO());
  const [horizon, setHorizon] = useState<WallHorizon>('day');
  const [addingType, setAddingType] = useState(false);
  const [selected, setSelected] = useState<WallPlacement | null>(null);
  const [dragTypeId, setDragTypeId] = useState<string | null>(null);
  const [hoverCol, setHoverCol] = useState<number | null>(null);

  const persist = (next: BlockWallData, msg?: string) => {
    save.mutate(
      { key: 'blockWall', value: { ...next, version: (data.version ?? 1) + 1 } },
      {
        onSuccess: () => msg && toast.success(msg),
        onError: () => toast.error('Could not save block wall'),
      },
    );
  };

  const typeById = useMemo(() => new Map(data.types.map((t) => [t.id, t])), [data.types]);

  const weekStart = mondayOf(date);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i)), [weekStart]);
  const monthKey = date.slice(0, 7);
  const yearKey = date.slice(0, 4);
  const daysInMonth = useMemo(() => {
    const [y, m] = monthKey.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }, [monthKey]);
  const monthDays = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => `${monthKey}-${String(i + 1).padStart(2, '0')}`),
    [monthKey, daysInMonth],
  );

  const weekPlacements = useMemo(
    () => data.placements.filter((p) => p.date >= weekStart && p.date <= addDaysISO(weekStart, 6)),
    [data.placements, weekStart],
  );
  const monthPlacements = useMemo(
    () => data.placements.filter((p) => p.date.startsWith(monthKey)),
    [data.placements, monthKey],
  );
  const yearPlacements = useMemo(
    () => data.placements.filter((p) => p.date.startsWith(`${yearKey}-`)),
    [data.placements, yearKey],
  );
  const dayPlacements = useMemo(
    () => data.placements.filter((p) => p.date === date),
    [data.placements, date],
  );
  const uniqueWeek = useMemo(() => new Set(weekPlacements.map((p) => p.typeId)).size, [weekPlacements]);
  const uniqueMonth = useMemo(() => new Set(monthPlacements.map((p) => p.typeId)).size, [monthPlacements]);
  const uniqueYear = useMemo(() => new Set(yearPlacements.map((p) => p.typeId)).size, [yearPlacements]);
  const occupied = useMemo(
    () => occupies(data.placements, typeById, date),
    [data.placements, typeById, date],
  );

  const scopePlacements =
    horizon === 'day'
      ? dayPlacements
      : horizon === 'week'
        ? weekPlacements
        : horizon === 'month'
          ? monthPlacements
          : yearPlacements;
  const uniqueScope =
    horizon === 'day'
      ? new Set(dayPlacements.map((p) => p.typeId)).size
      : horizon === 'week'
        ? uniqueWeek
        : horizon === 'month'
          ? uniqueMonth
          : uniqueYear;

  const placeAt = (typeId: string, col: number) => {
    const t = typeById.get(typeId);
    if (!t) return;
    const row = dropRow(t, col, occupied);
    if (row == null) {
      toast.message('No room for that piece — try another column');
      return;
    }
    const placement: WallPlacement = {
      id: newId('w'),
      typeId,
      date,
      col,
      row,
      createdAt: new Date().toISOString(),
    };
    persist({ ...data, placements: [...data.placements, placement] });
  };

  const place = (typeId: string) => {
    /* Click palette: drop into the first free column from the left. */
    for (let col = 0; col < COLS; col++) {
      const t = typeById.get(typeId);
      if (!t) return;
      if (dropRow(t, col, occupied) != null) {
        placeAt(typeId, col);
        return;
      }
    }
    toast.message('Wall is full for this day');
  };

  const updatePlacement = (id: string, patch: Partial<WallPlacement>) => {
    persist({
      ...data,
      placements: data.placements.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const removePlacement = (id: string) => {
    persist({ ...data, placements: data.placements.filter((p) => p.id !== id) }, 'Block removed');
    setSelected(null);
  };

  const onDropCol = (col: number, e: DragEvent) => {
    e.preventDefault();
    const typeId = e.dataTransfer.getData('text/wall-type') || dragTypeId;
    setDragTypeId(null);
    setHoverCol(null);
    if (typeId) placeAt(typeId, col);
  };

  const spring = reduceMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 22, mass: 0.7 };
  const calm = reduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const };
  const punchy = typeof document !== 'undefined' && document.documentElement.dataset.mode === 'punchy';

  const ghostCells = useMemo(() => {
    if (hoverCol == null || !dragTypeId) return [];
    const t = typeById.get(dragTypeId);
    if (!t) return [];
    const row = dropRow(t, hoverCol, occupied);
    if (row == null) return [];
    return cellsFor(t, hoverCol, row);
  }, [hoverCol, dragTypeId, typeById, occupied]);

  const placeInteractive = horizon === 'day';

  return (
    <div className="block-wall">
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <span className="emoji">🧱</span> Block Wall
            <InfoTooltip content="Stack polyomino bricks on Day, then inspect how they build across Week, Month, and Year. Click a brick to edit a note or remove it." />
          </h2>
          {horizon === 'day' && (
            <input type="date" value={date} aria-label="Wall date" onChange={(e) => setDate(e.target.value)} />
          )}
          {horizon === 'month' && (
            <input
              type="month"
              value={monthKey}
              aria-label="Wall month"
              onChange={(e) => setDate(`${e.target.value}-01`)}
            />
          )}
          {horizon === 'year' && (
            <input
              type="number"
              className="bw-year-input tabular-nums"
              value={yearKey}
              min={2000}
              max={2100}
              aria-label="Wall year"
              onChange={(e) => {
                const y = e.target.value.slice(0, 4);
                if (/^\d{4}$/.test(y)) setDate(`${y}-01-01`);
              }}
            />
          )}
        </div>

        <SectionTabs
          ariaLabel="Block wall horizon"
          tabs={WALL_HORIZONS}
          active={horizon}
          onChange={setHorizon}
        />

        <div className="bw-stats" aria-label="Block wall stats" style={{ marginTop: 14 }}>
          <div className="bw-stat">
            <strong className="tabular-nums">{scopePlacements.length}</strong>
            <span>
              {horizon === 'day' ? 'Blocks today' : horizon === 'week' ? 'This week' : horizon === 'month' ? 'This month' : 'This year'}
            </span>
          </div>
          <div className="bw-stat">
            <strong className="tabular-nums">{uniqueScope}</strong>
            <span>Unique activities</span>
          </div>
          {horizon === 'day' && (
            <div className="bw-stat">
              <strong className="tabular-nums">{weekPlacements.length}</strong>
              <span>This week</span>
            </div>
          )}
        </div>

        {placeInteractive && (
          <div className="bw-palette" aria-label="Block types">
            {data.types.map((t) => (
              <div key={t.id} className="bw-type-card">
                <button
                  type="button"
                  className={`bw-type bw-poly bw-poly-${normalizeShape(t.shape)}`}
                  style={{ '--bw': t.color } as CSSProperties}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/wall-type', t.id);
                    e.dataTransfer.effectAllowed = 'copy';
                    setDragTypeId(t.id);
                  }}
                  onDragEnd={() => {
                    setDragTypeId(null);
                    setHoverCol(null);
                  }}
                  onClick={() => place(t.id)}
                  title={`${t.label} · ${normalizeShape(t.shape)} — click or drag onto the wall`}
                >
                  <span className="bw-poly-preview" aria-hidden="true">
                    {SHAPE_CELLS[normalizeShape(t.shape)].map(([dc, dr], i) => (
                      <span key={i} style={{ gridColumn: dc + 1, gridRow: 4 - dr }} />
                    ))}
                  </span>
                  <span className="bw-type-emoji">{t.emoji}</span>
                  <span className="bw-type-label">{t.label}</span>
                </button>
              </div>
            ))}
            <button type="button" className="bw-type-add" onClick={() => setAddingType(true)}>
              + Add block type
            </button>
          </div>
        )}

        {horizon === 'day' && (
          <>
            <div className={`bw-grid-wrap ${dragTypeId ? 'dragging' : ''}`} aria-label="Activity wall">
              <div className="bw-wall-label">
                Wall · {new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
              </div>
              <div
                className="bw-grid"
                style={{ ['--bw-cols' as string]: COLS, ['--bw-rows' as string]: ROWS } as CSSProperties}
              >
                {Array.from({ length: COLS }, (_, col) => (
                  <div
                    key={`col-${col}`}
                    className={`bw-col-hit ${hoverCol === col ? 'hot' : ''}`}
                    style={{ gridColumn: col + 1, gridRow: `1 / span ${ROWS}` }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'copy';
                      setHoverCol(col);
                    }}
                    onDragLeave={() => setHoverCol((c) => (c === col ? null : c))}
                    onDrop={(e) => onDropCol(col, e)}
                    onClick={() => {
                      if (dragTypeId) placeAt(dragTypeId, col);
                    }}
                  />
                ))}
                {ghostCells.map(({ c, r }) => (
                  <div
                    key={`g-${c}-${r}`}
                    className="bw-cell ghost"
                    style={{
                      gridColumn: c + 1,
                      gridRow: ROWS - r,
                      background: typeById.get(dragTypeId!)?.color,
                    }}
                  />
                ))}
                <AnimatePresence initial={false}>
                  {dayPlacements.map((p) => {
                    const t = typeById.get(p.typeId);
                    if (!t || p.col == null || p.row == null) return null;
                    const cells = cellsFor(t, p.col, p.row);
                    return cells.map(({ c, r }, i) => (
                      <motion.button
                        key={`${p.id}-${i}`}
                        type="button"
                        className={`bw-cell filled ${i === 0 ? 'origin' : ''}`}
                        style={{
                          gridColumn: c + 1,
                          gridRow: ROWS - r,
                          '--bw': t.color,
                        } as CSSProperties}
                        initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.85 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={reduceMotion ? undefined : { opacity: 0, scale: 0.8 }}
                        transition={punchy ? spring : calm}
                        onClick={() => setSelected(p)}
                        title={t.label}
                        aria-label={`${t.label}${p.note ? ' · has note' : ''}`}
                      >
                        {i === 0 && (
                          <>
                            <span className="bw-cell-emoji">{t.emoji}</span>
                            {p.note ? <span className="bw-brick-note">📝</span> : null}
                          </>
                        )}
                      </motion.button>
                    ));
                  })}
                </AnimatePresence>
              </div>
              {dayPlacements.length === 0 && (
                <div className="bw-empty">Drag a brick onto a column — or tap a type — to stack today’s wall.</div>
              )}
            </div>
            <div className="bw-week" aria-label="Week strip">
              {weekDays.map((d, i) => {
                const count = data.placements.filter((p) => p.date === d).length;
                const isOn = d === date;
                return (
                  <button
                    key={d}
                    type="button"
                    className={`bw-day ${isOn ? 'on' : ''} ${count ? 'has' : ''}`}
                    onClick={() => setDate(d)}
                    aria-label={`${WEEKDAYS[i]} ${d}`}
                  >
                    <span>{WEEKDAYS[i]}</span>
                    <strong className="tabular-nums">{count || '·'}</strong>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {horizon === 'week' && (
          <HorizonColumns
            label={`Week of ${weekStart}`}
            columns={weekDays.map((d, i) => ({
              key: d,
              title: WEEKDAYS[i],
              sub: d.slice(8),
              placements: data.placements.filter((p) => p.date === d),
              onOpen: () => {
                setDate(d);
                setHorizon('day');
              },
            }))}
            typeById={typeById}
            onSelect={setSelected}
          />
        )}

        {horizon === 'month' && (
          <HorizonMosaic
            label={new Date(`${monthKey}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            days={monthDays}
            placements={data.placements}
            typeById={typeById}
            onOpenDay={(d) => {
              setDate(d);
              setHorizon('day');
            }}
            onSelect={setSelected}
          />
        )}

        {horizon === 'year' && (
          <HorizonColumns
            label={yearKey}
            columns={Array.from({ length: 12 }, (_, i) => {
              const mk = `${yearKey}-${String(i + 1).padStart(2, '0')}`;
              return {
                key: mk,
                title: new Date(`${mk}-01T12:00:00`).toLocaleDateString(undefined, { month: 'short' }),
                sub: String(data.placements.filter((p) => p.date.startsWith(mk)).length),
                placements: data.placements.filter((p) => p.date.startsWith(mk)),
                onOpen: () => {
                  setDate(`${mk}-01`);
                  setHorizon('month');
                },
              };
            })}
            typeById={typeById}
            onSelect={setSelected}
            dense
          />
        )}
      </section>

      <AnimatePresence>
        {addingType && (
          <AddTypeModal
            onClose={() => setAddingType(false)}
            onCreate={(t) => {
              persist({ ...data, types: [...data.types, t] }, 'Block type added');
              setAddingType(false);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selected && (
          <PlacementModal
            placement={selected}
            type={typeById.get(selected.typeId)}
            onClose={() => setSelected(null)}
            onSave={(note) => {
              updatePlacement(selected.id, { note });
              setSelected(null);
              toast.success('Note saved');
            }}
            onRemove={() => removePlacement(selected.id)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function StackedBricks({
  placements,
  typeById,
  onSelect,
  dense,
}: {
  placements: WallPlacement[];
  typeById: Map<string, WallBlockType>;
  onSelect: (p: WallPlacement) => void;
  dense?: boolean;
}) {
  const sorted = [...placements].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (sorted.length === 0) {
    return <div className="bw-col-empty">—</div>;
  }
  return (
    <div className={`bw-stack ${dense ? 'dense' : ''}`}>
      {sorted.map((p) => {
        const t = typeById.get(p.typeId);
        if (!t) return null;
        return (
          <button
            key={p.id}
            type="button"
            className="bw-stack-brick"
            style={{ '--bw': t.color } as CSSProperties}
            title={t.label}
            aria-label={`${t.label}${p.note ? ' · has note' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(p);
            }}
          >
            <span>{t.emoji}</span>
            {!dense && <span className="bw-stack-label">{t.label}</span>}
            {p.note ? <span className="bw-brick-note">📝</span> : null}
          </button>
        );
      })}
    </div>
  );
}

function HorizonColumns({
  label,
  columns,
  typeById,
  onSelect,
  dense,
}: {
  label: string;
  columns: {
    key: string;
    title: string;
    sub: string;
    placements: WallPlacement[];
    onOpen: () => void;
  }[];
  typeById: Map<string, WallBlockType>;
  onSelect: (p: WallPlacement) => void;
  dense?: boolean;
}) {
  return (
    <div className="bw-horizon-wrap" aria-label={label}>
      <div className="bw-wall-label">{label}</div>
      <div className={`bw-horizon-cols ${dense ? 'dense' : ''}`}>
        {columns.map((col) => (
          <div key={col.key} className="bw-horizon-col">
            <button type="button" className="bw-horizon-col-head" onClick={col.onOpen}>
              <span>{col.title}</span>
              <strong className="tabular-nums">{col.sub}</strong>
            </button>
            <StackedBricks placements={col.placements} typeById={typeById} onSelect={onSelect} dense={dense} />
          </div>
        ))}
      </div>
    </div>
  );
}

function HorizonMosaic({
  label,
  days,
  placements,
  typeById,
  onOpenDay,
  onSelect,
}: {
  label: string;
  days: string[];
  placements: WallPlacement[];
  typeById: Map<string, WallBlockType>;
  onOpenDay: (d: string) => void;
  onSelect: (p: WallPlacement) => void;
}) {
  const byDay = useMemo(() => {
    const m = new Map<string, WallPlacement[]>();
    for (const d of days) m.set(d, []);
    for (const p of placements) {
      if (!m.has(p.date)) continue;
      m.get(p.date)!.push(p);
    }
    return m;
  }, [days, placements]);

  return (
    <div className="bw-horizon-wrap" aria-label={label}>
      <div className="bw-wall-label">{label}</div>
      <div className="bw-mosaic">
        {days.map((d) => {
          const list = byDay.get(d) ?? [];
          return (
            <div key={d} className={`bw-mosaic-day ${list.length ? 'has' : ''}`}>
              <button type="button" className="bw-mosaic-num tabular-nums" onClick={() => onOpenDay(d)}>
                {Number(d.slice(8))}
              </button>
              <StackedBricks placements={list} typeById={typeById} onSelect={onSelect} dense />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AddTypeModal({ onClose, onCreate }: { onClose: () => void; onCreate: (t: WallBlockType) => void }) {
  const [label, setLabel] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const defaultEmoji = '✨';
  const [color, setColor] = useState(COLORS[0]);
  const [shape, setShape] = useState<WallShape>('L');

  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="modal"
        role="dialog"
        aria-labelledby="bw-add-title"
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="bw-add-title">Add block type</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          Custom label, emoji (reset to default), colour, and polyomino shape.
        </p>
        <label className="field">
          <span>Label</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Piano" autoFocus />
        </label>
        <div className="field">
          <span>Emoji</span>
          <EmojiPicker value={emoji} onChange={setEmoji} label="Block emoji" defaultValue={defaultEmoji} />
        </div>
        <div className="field">
          <span>Colour</span>
          <div className="bw-colors">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`bw-color ${color === c ? 'on' : ''}`}
                style={{ background: c }}
                aria-label={c}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>
        <div className="field">
          <span>Shape</span>
          <div className="bw-shapes">
            {SHAPES.map((s) => (
              <button key={s.id} type="button" className={`bw-shape-pick ${shape === s.id ? 'on' : ''}`} onClick={() => setShape(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!label.trim()}
            onClick={() =>
              onCreate({
                id: newId('bt'),
                label: label.trim(),
                emoji,
                defaultEmoji,
                color,
                shape,
              })
            }
          >
            Create
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function PlacementModal({
  placement,
  type,
  onClose,
  onSave,
  onRemove,
}: {
  placement: WallPlacement;
  type?: WallBlockType;
  onClose: () => void;
  onSave: (note: string) => void;
  onRemove: () => void;
}) {
  const [note, setNote] = useState(placement.note ?? '');
  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="modal"
        role="dialog"
        aria-labelledby="bw-place-title"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="bw-place-title">
          {type?.emoji ?? '🧱'} {type?.label ?? 'Block'}
        </h3>
        <p className="muted" style={{ marginTop: 0 }}>
          {new Date(`${placement.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
        </p>
        <label className="field">
          <span>Short note</span>
          <textarea value={note} rows={3} onChange={(e) => setNote(e.target.value)} placeholder="How did it feel?" />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger, #c44)' }} onClick={onRemove}>
            Remove
          </button>
          <div style={{ flex: 1 }} />
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onSave(note.trim())}>
            Save
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
