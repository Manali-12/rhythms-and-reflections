import { useEffect, useRef } from 'react';

/**
 * Auto-sizing plain textarea: grows with its content up to `maxHeight`,
 * then scrolls internally so long reflections are never clipped.
 */
export function AutoTextarea({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = '',
  minHeight = 120,
  maxHeight = 420,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  minHeight?: number;
  maxHeight?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, minHeight), maxHeight)}px`;
  }, [value, minHeight, maxHeight]);

  return (
    <textarea
      ref={ref}
      className={`auto-textarea ${className}`}
      rows={3}
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
