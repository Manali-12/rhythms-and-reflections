import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon';

/**
 * Subtle ⓘ icon next to a section header. Hovering or keyboard-focusing it
 * reveals the full explanation in a crisp floating bubble; clicking pins it
 * open (handy on touch) and clicking again or outside closes it.
 * Replaces instructional subtext across all views.
 */
export function InfoTooltip({
  content,
  label = 'How this works',
  align = 'left',
  className = '',
}: {
  content: string;
  label?: string;
  align?: 'left' | 'right';
  className?: string;
}) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [pinned, setPinned] = useState(false);
  const id = useId();
  const rootRef = useRef<HTMLSpanElement>(null);
  const open = hover || focus || pinned;

  useEffect(() => {
    if (!pinned) return;
    const close = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setPinned(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [pinned]);

  const toggle = () => {
    if (pinned) {
      setPinned(false);
      setHover(false);
      setFocus(false);
    } else {
      setPinned(true);
    }
  };

  return (
    <span
      ref={rootRef}
      className={`info-tip ${align === 'right' ? 'right' : ''} ${className}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setFocus(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocus(false);
          setPinned(false);
        }
      }}
    >
      <button
        type="button"
        className="info-tip-trigger"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setPinned(false);
            setFocus(false);
          }
        }}
      >
        <Icon name="info" size={14} strokeWidth={1.9} />
      </button>
      {open && (
        <span role="tooltip" id={id} className="info-tip-bubble">
          {content}
        </span>
      )}
    </span>
  );
}
