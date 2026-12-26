import { InfoTooltip } from '../../components/InfoTooltip';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { WIDGETS } from '../hub/CounterWidgets';

/** Habit row shape shared by the tracker/insights pages. */
export type Habit = {
  id: string;
  name: string;
  type: 'CHECKBOX' | 'NUMERIC';
  targetValue: number | null;
  unit: string | null;
  color: string | null;
  counterKey?: string | null;
  isActive?: boolean;
};

const COLORS = ['#4f8a6b', '#4a90a4', '#8b6fb0', '#d08c60', '#c85f86', '#e0a83c', '#3f7fc4', '#7a63c9'];

const modalMotion = {
  initial: { opacity: 0, scale: 0.96, y: 12 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.97, y: 8 },
  transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
};

/**
 * ➕/✏️ Habit create + edit modal (Insights & Month → Habits).
 * The “Show on dashboard as” select sets `habits.counter_key` — once linked,
 * the widget and the habit log keep each other in sync automatically (the
 * server mirrors both directions; see `widget-sync.ts`).
 */
export function HabitFormModal({ habit, onClose }: { habit: Habit | null; onClose: () => void }) {
  const qc = useQueryClient();
  const editing = habit != null;

  const [name, setName] = useState(habit?.name ?? '');
  const [type, setType] = useState<'CHECKBOX' | 'NUMERIC'>(habit?.type ?? 'NUMERIC');
  const [target, setTarget] = useState(habit?.targetValue != null ? String(habit.targetValue) : '');
  const [unit, setUnit] = useState(habit?.unit ?? '');
  const [color, setColor] = useState(habit?.color ?? COLORS[0]);
  const [counterKey, setCounterKey] = useState(habit?.counterKey ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // widget links already claimed by a DIFFERENT habit are disabled
  const { data: habits = [] } = useQuery<Habit[]>({ queryKey: ['habits'], queryFn: () => api.get('/habits') });
  const taken = new Set(habits.filter((h) => h.id !== habit?.id && h.counterKey).map((h) => h.counterKey as string));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['habits'] });
    qc.invalidateQueries({ queryKey: ['habit-logs'] });
    qc.invalidateQueries({ queryKey: ['habit-stats'] });
    qc.invalidateQueries({ queryKey: ['habit-history'] });
    qc.invalidateQueries({ queryKey: ['daily-counters'] }); // linked widget may have moved
  };

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        name: name.trim(),
        type,
        targetValue: type === 'NUMERIC' && target !== '' ? Number(target) : null,
        unit: type === 'NUMERIC' ? unit.trim() || null : null,
        color,
        counterKey: counterKey || null,
      };
      return editing ? api.patch(`/habits/${habit.id}`, body) : api.post('/habits', body);
    },
    onSuccess: () => {
      toast.success(editing ? 'Habit updated' : 'Habit added 🌱');
      invalidate();
      onClose();
    },
    onError: () => toast.error('Could not save the habit'),
  });

  const remove = useMutation({
    mutationFn: () => api.del(`/habits/${habit!.id}`),
    onSuccess: () => {
      toast.success('Habit deleted');
      invalidate();
      onClose();
    },
    onError: () => toast.error('Could not delete the habit'),
  });

  const canSave = name.trim().length > 0 && (type === 'CHECKBOX' || target === '' || Number.isFinite(Number(target)));

  return (
    <motion.div className="modal-backdrop" {...modalMotion} onClick={onClose}>
      <motion.div className="modal" {...modalMotion} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={editing ? 'Edit habit' : 'Add habit'}>
        <h2 style={{ marginTop: 0 }}>{editing ? '✏️ Edit habit' : '🌱 Add a habit'}</h2>

        <div className="field">
          <label htmlFor="habit-name">Name</label>
          <input
            id="habit-name"
            type="text"
            value={name}
            maxLength={80}
            autoFocus
            placeholder="e.g. 💧 Drink water"
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="field">
          <label>How do you track it?</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`btn ${type === 'NUMERIC' ? 'btn-primary' : ''}`}
              onClick={() => setType('NUMERIC')}
              aria-pressed={type === 'NUMERIC'}
            >
              🔢 A number (steps, litres…)
            </button>
            <button
              type="button"
              className={`btn ${type === 'CHECKBOX' ? 'btn-primary' : ''}`}
              onClick={() => setType('CHECKBOX')}
              aria-pressed={type === 'CHECKBOX'}
            >
              ✓ Just done / not done
            </button>
          </div>
        </div>

        {type === 'NUMERIC' && (
          <div className="field" style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <label htmlFor="habit-target">Daily target</label>
              <input id="habit-target" type="number" min={0} value={target} placeholder="e.g. 8" onChange={(e) => setTarget(e.target.value)} />
            </div>
            <div style={{ flex: 1 }}>
              <label htmlFor="habit-unit">Unit</label>
              <input id="habit-unit" type="text" maxLength={20} value={unit} placeholder="glasses" onChange={(e) => setUnit(e.target.value)} />
            </div>
          </div>
        )}

        <div className="field">
          <label>Colour</label>
          <div className="vb-swatches" role="group" aria-label="Habit colour">
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                className={`vb-swatch ${color === c ? 'on' : ''}`}
                style={{ background: c }}
                aria-label={`Colour ${c}`}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="habit-widget">Show on dashboard as</label>
          <select id="habit-widget" value={counterKey} onChange={(e) => setCounterKey(e.target.value)}>
            <option value="">Not on the dashboard</option>
            {WIDGETS.map((w) => (
              <option key={w.id} value={w.id} disabled={taken.has(w.id)}>
                {w.emoji} {w.name}
                {taken.has(w.id) ? ' — already linked to another habit' : ''}
              </option>
            ))}
          </select>
          <div style={{ margin: '6px 0 0' }}><InfoTooltip content="Linked habits and dashboard widgets update each other automatically (same number, both ways)." /></div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 16 }}>
          <span>
            {editing && (
              <button
                type="button"
                className="btn"
                onClick={() => (confirmDelete ? remove.mutate() : setConfirmDelete(true))}
                disabled={remove.isPending}
                style={confirmDelete ? { color: 'var(--danger, #c0392b)' } : undefined}
              >
                {confirmDelete ? 'Sure? Delete for good' : '🗑 Delete'}
              </button>
            )}
          </span>
          <span style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={() => save.mutate()} disabled={!canSave || save.isPending}>
              {save.isPending ? 'Saving…' : editing ? 'Save changes' : 'Add habit'}
            </button>
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}
