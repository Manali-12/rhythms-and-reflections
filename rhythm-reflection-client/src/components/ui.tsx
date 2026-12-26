import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { Icon } from './Icon';

/* ------------------------------------------------------------------ Button */

type ButtonVariant = 'secondary' | 'primary' | 'ghost' | 'danger';
type ButtonSize = 'md' | 'sm';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Stretch to container width — prefer false for compact actions. */
  block?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', block, className = '', type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`ui-btn ui-btn-${variant} ui-btn-${size}${block ? ' ui-btn-block' : ''} ${className}`.trim()}
      {...rest}
    />
  );
});

/* ------------------------------------------------------------------ IconButton */

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  tone?: 'default' | 'danger';
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, tone = 'default', className = '', type = 'button', children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={rest.title ?? label}
      className={`ui-icon-btn${tone === 'danger' ? ' danger' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ------------------------------------------------------------------ Input */

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  /** Use tabular figures for amounts / counts. */
  tabular?: boolean;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className = '', tabular, type = 'text', ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type}
      className={`ui-input${tabular || type === 'number' ? ' tabular' : ''} ${className}`.trim()}
      {...rest}
    />
  );
});

/* ------------------------------------------------------------------ Select */

export type SelectOption = { value: string; label: string };

export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
  options: SelectOption[];
  /** Accessible name when no visible label wraps the control. */
  label?: string;
};

/**
 * Token-styled select — native `<select>` for reliable keyboard/a11y,
 * with a custom chevron and Calm/Punch-friendly border (no harsh OS chrome).
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className = '', options, label, id, ...rest },
  ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <span className={`ui-select-wrap ${className}`.trim()}>
      <select ref={ref} id={selectId} className="ui-select" aria-label={label ?? rest['aria-label']} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span className="ui-select-chevron" aria-hidden="true">
        <Icon name="chevron-down" size={14} strokeWidth={2.2} />
      </span>
    </span>
  );
});

/* ------------------------------------------------------------------ Overflow / action menu */

export type MenuItem = {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
};

export function ActionMenu({
  label = 'More actions',
  items,
  className = '',
}: {
  label?: string;
  items: MenuItem[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={`ui-action-menu ${className}`.trim()} ref={rootRef}>
      <IconButton label={label} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((v) => !v)}>
        ···
      </IconButton>
      {open && (
        <div className="ui-action-pop" role="menu">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className={`ui-action-item${item.danger ? ' danger' : ''}`}
              disabled={item.disabled}
              onClick={() => {
                if (item.disabled) return;
                item.onSelect();
                setOpen(false);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ helpers used as Link-styled buttons via className */

export function btnClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md') {
  return `ui-btn ui-btn-${variant} ui-btn-${size}`;
}

export type { ReactNode };
