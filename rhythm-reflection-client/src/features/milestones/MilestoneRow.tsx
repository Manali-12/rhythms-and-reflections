import { useEffect, useState } from 'react';

export type MilestoneStatus = 'PLANNED' | 'IN_PROGRESS' | 'DONE' | 'DROPPED';

export type Milestone = {
  id: string;
  title: string;
  horizon: string;
  periodDate: string | null;
  color: string | null;
  status: MilestoneStatus;
  sortOrder: number;
  notes: string;
};

/* ------------------------------------------------------ milestone colours */

export const MILESTONE_COLORS = [
  { id: 'sage', label: 'Sage', bg: '#e3f0e6', dot: '#6b8f71' },
  { id: 'sky', label: 'Sky', bg: '#e4eef8', dot: '#5b8fbf' },
  { id: 'lavender', label: 'Lavender', bg: '#eee8f8', dot: '#8a6fc0' },
  { id: 'rose', label: 'Rose', bg: '#f9e6ea', dot: '#c46a7e' },
  { id: 'peach', label: 'Peach', bg: '#fdeade', dot: '#d98a5b' },
  { id: 'lemon', label: 'Lemon', bg: '#fbf4d6', dot: '#c4a63a' },
  { id: 'mint', label: 'Mint', bg: '#dff4ee', dot: '#3f9f8a' },
  { id: 'stone', label: 'Stone', bg: '#f0ede7', dot: '#9a9184' },
] as const;

export const DEFAULT_COLOR = MILESTONE_COLORS[MILESTONE_COLORS.length - 1];
export const colorById = (id?: string | null) => MILESTONE_COLORS.find((c) => c.id === id) ?? DEFAULT_COLOR;

export const EMOJI_CHOICES = ['🎯', '🏔️', '🏃', '💪', '📚', '💰', '✈️', '🎨', '🧘', '🌱', '🎓', '🚀', '🧠', '❤️', '🏡', '🏆'];

/* --------------------------------------------------------- milestone row */

export function MilestoneRow({
  milestone,
  index,
  total,
  onToggle,
  onProgress,
  onRename,
  onColor,
  onMove,
  onDelete,
}: {
  milestone: Milestone;
  index: number;
  total: number;
  onToggle: () => void;
  onProgress: () => void;
  onRename: (title: string) => void;
  onColor: (color: string) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}) {
  const [title, setTitle] = useState(milestone.title);
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => setTitle(milestone.title), [milestone.title]);

  const done = milestone.status === 'DONE';
  const inProgress = milestone.status === 'IN_PROGRESS';
  const color = colorById(milestone.color);

  return (
    <div
      className={`milestone-row ${done ? 'done' : ''} ${inProgress ? 'in-progress' : ''}`}
      style={{ background: color.bg, boxShadow: `inset 4px 0 0 ${color.dot}` }}
    >
      <div className="ms-move">
        <button
          type="button"
          className="ms-move-btn"
          aria-label={`Move ${milestone.title} up`}
          title="Move up"
          disabled={index === 0}
          onClick={() => onMove(-1)}
        >
          ▲
        </button>
        <button
          type="button"
          className="ms-move-btn"
          aria-label={`Move ${milestone.title} down`}
          title="Move down"
          disabled={index === total - 1}
          onClick={() => onMove(1)}
        >
          ▼
        </button>
      </div>
      <button
        type="button"
        className={`todo-check ${done ? 'done' : ''}`}
        aria-label={done ? `Mark ${milestone.title} as not done` : `Mark ${milestone.title} as done`}
        aria-pressed={done}
        onClick={onToggle}
      >
        {done ? '✓' : ''}
      </button>
      <input
        className="todo-title milestone-title"
        value={title}
        aria-label="Milestone"
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => {
          const next = title.trim();
          if (next && next !== milestone.title) onRename(next);
          else if (!next) setTitle(milestone.title);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
      />
      {!done && (
        <button
          type="button"
          className={`todo-progress ${inProgress ? 'on' : ''}`}
          aria-label={inProgress ? `Mark ${milestone.title} as not in progress` : `Mark ${milestone.title} as in progress`}
          aria-pressed={inProgress}
          onClick={onProgress}
        >
          ◐ In progress
        </button>
      )}
      <button
        type="button"
        className="color-dot-btn"
        style={{ background: color.dot }}
        aria-label={`Change colour for ${milestone.title}`}
        aria-expanded={paletteOpen}
        title="Change box colour"
        onClick={() => setPaletteOpen((v) => !v)}
      />
      <button type="button" className="todo-delete" aria-label={`Delete ${milestone.title}`} onClick={onDelete}>
        ✕
      </button>
      {paletteOpen && (
        <div className="milestone-palette" role="group" aria-label="Milestone colour">
          {MILESTONE_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`color-swatch ${c.id === color.id ? 'active' : ''}`}
              style={{ background: c.dot }}
              title={c.label}
              aria-label={c.label}
              aria-pressed={c.id === color.id}
              onClick={() => {
                onColor(c.id);
                setPaletteOpen(false);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
