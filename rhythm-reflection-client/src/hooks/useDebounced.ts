import { useRef } from 'react';

/** Debounced wrapper around a callback; the timer lives in a ref so it survives re-renders. */
export function useDebounced<T extends (...args: any[]) => void>(fn: T, delay: number) {
  const timer = useRef<number | null>(null);
  return (...args: Parameters<T>) => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => fn(...args), delay);
  };
}
