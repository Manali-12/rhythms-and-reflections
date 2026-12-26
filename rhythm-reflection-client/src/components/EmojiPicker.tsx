import { useEffect, useState } from 'react';

/** Quick-pick set shared by every emoji picker (callers may pass their own list). */
export const QUICK_EMOJI = [
  '😀', '😄', '😊', '🥰', '😍', '🤩', '😉', '😌', '😴', '🤔',
  '😅', '😂', '🥹', '😎', '🤓', '😇', '🙃', '😋', '🤗', '😮',
  '😢', '😭', '😡', '🤯', '🥳', '😬', '👍', '👎', '👏', '🙌',
  '💪', '🙏', '🤝', '❤️', '🧡', '💛', '💚', '💙', '💜', '✨',
  '🔥', '⭐', '🎉', '🎯', '🏆', '📚', '📖', '✍️', '🎨', '🎵',
  '🏃', '🚶', '🧘', '🌱', '🌸', '☀️', '🌙', '⛅', '🌊', '🍀',
  '🏡', '🐶', '🐱', '🍜', '☕', '🎁', '📸', '🧠', '💡', '🗓️',
  '✅', '⏰', '💸', '🚀', '🏔️', '🕊️', '🌈', '🌻',
];

/**
 * 🙂 Emoji picker — a trigger button showing the current emoji that opens a
 * popover grid (plus a “paste any emoji” field). Used for the 📷 photo of the
 * day and 📚 library emoji, matching the vision-board/milestone pickers.
 */
export function EmojiPicker({
  value,
  onChange,
  label,
  id,
  placeholder = '😀',
  className = '',
  options = QUICK_EMOJI,
  defaultValue,
}: {
  value: string;
  onChange: (emoji: string) => void;
  /** Accessible name for the trigger. */
  label: string;
  id?: string;
  placeholder?: string;
  /** Extra class for the trigger so it can match its sibling inputs. */
  className?: string;
  options?: string[];
  /** When set, a Reset control appears if `value` differs. */
  defaultValue?: string;
}) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const pick = (emoji: string) => {
    onChange(emoji);
    setCustom('');
    setOpen(false);
  };

  return (
    <span className="emoji-wrap">
      <button
        type="button"
        id={id}
        className={`emoji-trigger ${className}`}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {value || placeholder}
      </button>
      {open && (
        <>
          <button
            type="button"
            className="emoji-pop-backdrop"
            aria-label="Close emoji picker"
            onClick={() => setOpen(false)}
          />
          <div className="emoji-pop" role="listbox" aria-label="Pick an emoji">
            <div className="emoji-grid">
              {options.map((e) => (
                <button
                  type="button"
                  key={e}
                  role="option"
                  aria-selected={e === value}
                  className={`emoji-opt ${e === value ? 'on' : ''}`}
                  onClick={() => pick(e)}
                >
                  {e}
                </button>
              ))}
            </div>
            <input
              className="emoji-custom"
              value={custom}
              maxLength={8}
              placeholder="Paste any emoji…"
              aria-label="Paste any emoji"
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && custom.trim()) pick(custom.trim());
              }}
            />
            {defaultValue !== undefined && value !== defaultValue && (
              <button
                type="button"
                className="emoji-reset"
                onClick={() => pick(defaultValue)}
              >
                ↺ Reset to default
              </button>
            )}
          </div>
        </>
      )}
    </span>
  );
}
