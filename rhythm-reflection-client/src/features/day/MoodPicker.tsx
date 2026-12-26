import { useState, type CSSProperties } from 'react';
import { toast } from 'sonner';
import { makeCustomMoodId, setCustomMoods, useMoods } from '../../lib/moods';

const MOOD_EMOJIS = ['✨', '😊', '🥰', '🤩', '😎', '🙂', '🫶', '🌈', '🌻', '🕊️', '⚡', '🫧'];
const MOOD_COLORS = ['#f2c94c', '#6fcf97', '#eb6b5d', '#6f9fd8', '#a78bd9', '#e5989b', '#56c2c2', '#b0aba2'];

/** Mood of the day selector — six built-ins plus user-created moods. */
export function MoodPicker({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (id: string) => void;
  /** Dense chip row for the Today right rail (hides custom-mood composer). */
  compact?: boolean;
}) {
  const moods = useMoods();
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [color, setColor] = useState(MOOD_COLORS[4]);

  const toggle = (id: string) => onChange(value === id ? '' : id);

  const save = () => {
    const name = label.trim();
    if (!name) return;
    if (moods.some((m) => m.label.toLowerCase() === name.toLowerCase())) {
      toast.error('A mood with that name already exists');
      return;
    }
    const mood = {
      id: makeCustomMoodId(name),
      label: name.slice(0, 28),
      emoji: emoji || '✨',
      color,
      blurb: 'Your custom mood',
      custom: true,
    };
    setCustomMoods([...moods.filter((m) => m.custom), mood]);
    onChange(mood.id);
    setLabel('');
    setEmoji('✨');
    setColor(MOOD_COLORS[4]);
    setAdding(false);
    toast.success(`Mood “${mood.label}” added ✨`);
  };

  const remove = (id: string, name: string) => {
    setCustomMoods(moods.filter((m) => m.id !== id));
    if (value === id) onChange('');
    toast(`Removed “${name}”`);
  };

  return (
    <div className={`mood-picker-wrap ${compact ? 'compact' : ''}`}>
      <div className={`mood-picker ${compact ? 'compact' : ''}`} role="radiogroup" aria-label="Mood of the day">
        {moods.map((m) => (
          <div key={m.id} className={`mood-chip-wrap ${m.custom ? 'custom' : ''}`}>
            <button
              type="button"
              role="radio"
              aria-checked={value === m.id}
              className={`mood-chip ${value === m.id ? 'active' : ''}`}
              style={{ '--mood': m.color } as CSSProperties}
              title={m.blurb}
              onClick={() => toggle(m.id)}
            >
              <span className="mood-chip-emoji">{m.emoji}</span>
              <span className="mood-chip-label">{m.label}</span>
            </button>
            {m.custom && !compact && (
              <button
                type="button"
                className="mood-chip-del"
                aria-label={`Delete custom mood ${m.label}`}
                title={`Delete ${m.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  remove(m.id, m.label);
                }}
              >
                ×
              </button>
            )}
          </div>
        ))}
        {!compact && (
          <button
            type="button"
            className={`mood-chip mood-add ${adding ? 'active' : ''}`}
            aria-expanded={adding}
            onClick={() => setAdding((v) => !v)}
          >
            <span className="mood-chip-emoji">＋</span>
            <span className="mood-chip-label">Add mood</span>
          </button>
        )}
      </div>

      {adding && !compact && (
        <div className="mood-add-pop" role="dialog" aria-label="Create a custom mood">
          <div className="mood-add-row">
            <input
              type="text"
              autoFocus
              maxLength={28}
              placeholder="Mood name (e.g. Playful)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save();
                if (e.key === 'Escape') setAdding(false);
              }}
              aria-label="Mood name"
            />
            <button type="button" className="btn btn-primary" onClick={save} disabled={!label.trim()}>Add</button>
            <button type="button" className="btn" onClick={() => setAdding(false)}>Cancel</button>
          </div>
          <div className="mood-add-choices">
            <span className="muted" style={{ fontSize: 11.5 }}>Icon</span>
            <div className="mood-add-emojis">
              {MOOD_EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  className={`mood-emoji-opt ${emoji === e ? 'active' : ''}`}
                  onClick={() => setEmoji(e)}
                  aria-label={`Use ${e}`}
                >
                  {e}
                </button>
              ))}
            </div>
            {emoji !== '✨' && (
              <button type="button" className="btn btn-small" onClick={() => setEmoji('✨')}>
                ↺ Reset icon
              </button>
            )}
          </div>
          <div className="mood-add-choices">
            <span className="muted" style={{ fontSize: 11.5 }}>Color</span>
            <div className="mood-color-opts">
              {MOOD_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`mood-color-opt ${color === c ? 'active' : ''}`}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                  aria-label={`Use colour ${c}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
