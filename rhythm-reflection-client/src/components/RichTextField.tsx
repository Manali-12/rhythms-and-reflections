import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { renderRich } from '../lib/rich';

type SharedProps = {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
};

type Props = SharedProps & {
  /** Multi-line (default) or single-line. */
  singleLine?: boolean;
  /**
   * `rich` (default): markdown toolbar + formatted display when blurred.
   * `plain`: no toolbar, raw text only — for titles that must stay unformatted.
   */
  mode?: 'rich' | 'plain';
  rows?: number;
  minHeight?: number;
  maxHeight?: number;
  /** Fired when Enter is pressed (single-line only). */
  onEnter?: () => void;
};

const SWATCHES = ['#e11d48', '#ea580c', '#ca8a04', '#16a34a', '#0891b2', '#2563eb', '#9333ea', '#7c3aed'];

/**
 * Shared text field used wherever optional formatting is allowed.
 * Blurred view renders bold/italic/links/colour via `renderRich` — never shows
 * literal `**` asterisks. Formatting toolbar appears only on hover / focus.
 */
export function RichTextField({
  value,
  onChange,
  placeholder,
  ariaLabel,
  disabled,
  singleLine,
  mode = 'rich',
  className = '',
  rows = 3,
  minHeight,
  maxHeight = 360,
  id,
  onEnter,
}: Props) {
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [swatchesOpen, setSwatchesOpen] = useState(false);
  const rich = mode === 'rich';

  useEffect(() => {
    if (!editing || singleLine) return;
    const el = ref.current as HTMLTextAreaElement | null;
    if (!el) return;
    const floor = minHeight ?? rows * 22;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, floor), maxHeight)}px`;
  }, [value, editing, singleLine, rows, minHeight, maxHeight]);

  const wrap = (open: string, close: string, placeholderText: string) => {
    const ta = ref.current;
    if (!ta || disabled) return;
    const { selectionStart: s, selectionEnd: e } = ta;
    const selected = value.slice(s, e);
    const inner = selected || placeholderText;
    const next = value.slice(0, s) + open + inner + close + value.slice(e);
    onChange(next);
    const innerStart = s + open.length;
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(innerStart, innerStart + inner.length);
    });
    setSwatchesOpen(false);
  };

  const wrapLink = () => {
    const ta = ref.current;
    if (!ta || disabled) return;
    const { selectionStart: s, selectionEnd: e } = ta;
    const selected = value.slice(s, e) || 'link text';
    const url = 'https://';
    const next = value.slice(0, s) + `[${selected}](${url})` + value.slice(e);
    onChange(next);
    const urlStart = s + selected.length + 3;
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(urlStart, urlStart + url.length);
    });
    setSwatchesOpen(false);
  };

  const beginEdit = () => {
    if (disabled) return;
    setEditing(true);
    requestAnimationFrame(() => ref.current?.focus());
  };

  const endEdit = () => {
    setEditing(false);
    setSwatchesOpen(false);
  };

  const btn = (label: ReactNode, title: string, onClick: () => void, active = false) => (
    <button
      type="button"
      className={`rich-btn ${active ? 'active' : ''}`}
      title={title}
      aria-label={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </button>
  );

  const showEditor = !rich || editing || !value.trim();

  const field = singleLine ? (
    <input
      ref={ref as RefObject<HTMLInputElement>}
      type="text"
      id={id}
      className={`rich-input ${className}`}
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => setEditing(true)}
      onBlur={endEdit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && onEnter) {
          e.preventDefault();
          onEnter();
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  ) : (
    <textarea
      ref={ref as RefObject<HTMLTextAreaElement>}
      id={id}
      className={`rich-input auto-grow ${className}`}
      rows={rows}
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => setEditing(true)}
      onBlur={endEdit}
      style={minHeight ? { minHeight } : undefined}
    />
  );

  return (
    <div className={`rich-field ${rich ? 'is-rich' : 'is-plain'} ${editing ? 'is-editing' : ''} ${singleLine ? 'is-single' : 'is-multi'}`}>
      {rich && (
        <div className="rich-bar" role="toolbar" aria-label="Text formatting" aria-hidden={!editing}>
          {btn(<strong>B</strong>, 'Bold', () => wrap('**', '**', 'bold text'))}
          {btn(<em>I</em>, 'Italic', () => wrap('*', '*', 'italic text'))}
          {btn(<span>🔗</span>, 'Add link', wrapLink)}
          {btn(<span>🎨</span>, 'Change text colour', () => setSwatchesOpen((v) => !v), swatchesOpen)}
          {swatchesOpen && (
            <span className="rich-swatches" role="listbox" aria-label="Colours">
              {SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className="rich-swatch"
                  style={{ background: hex }}
                  aria-label={`Colour ${hex}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => wrap(`{{#${hex}|`, '}}', 'coloured text')}
                />
              ))}
            </span>
          )}
        </div>
      )}

      {rich && !showEditor ? (
        <button
          type="button"
          className={`rich-display ${className} ${singleLine ? 'is-single' : ''}`}
          onClick={beginEdit}
          aria-label={ariaLabel ? `Edit ${ariaLabel}` : 'Edit text'}
        >
          {renderRich(value)}
        </button>
      ) : (
        field
      )}
    </div>
  );
}

/** @deprecated Prefer `RichTextField` — kept as a thin alias for existing imports. */
export const RichTextarea = RichTextField;
