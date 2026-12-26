import { useSyncExternalStore } from 'react';
import { api } from '../api/client';

/**
 * The six built-in daily moods — each is a COLOUR, so a range of days can be
 * rendered as colour shades (the Insights → 🎨 Moods river/calendar).
 *
 * Stored in `daily_entries.mood` as the id; optional free text in `moodNote`.
 * Users can add their own moods (persisted locally + in workspace settings),
 * which share the same id space and render identically everywhere.
 */
export type MoodId = 'sunny' | 'calm' | 'tense' | 'low' | 'reflective' | 'foggy' | (string & {});

export type Mood = {
  id: MoodId;
  emoji: string;
  label: string;
  /** Shade used for chips, calendar cells and the mood river. */
  color: string;
  blurb: string;
  custom?: boolean;
};

export const MOODS: Mood[] = [
  { id: 'sunny', emoji: '🌞', label: 'Sunny', color: '#f2c94c', blurb: 'Bright & energised' },
  { id: 'calm', emoji: '😌', label: 'Calm', color: '#6fcf97', blurb: 'Steady & at ease' },
  { id: 'tense', emoji: '😖', label: 'Tense', color: '#eb6b5d', blurb: 'Wired & pressured' },
  { id: 'low', emoji: '😔', label: 'Low', color: '#6f9fd8', blurb: 'Heavy & drained' },
  { id: 'reflective', emoji: '🌙', label: 'Reflective', color: '#a78bd9', blurb: 'Quiet & inward' },
  { id: 'foggy', emoji: '🌫️', label: 'Foggy', color: '#b0aba2', blurb: 'Blurred & unfocused' },
];

export const CUSTOM_MOODS_KEY = 'rr-custom-moods';
const listeners = new Set<() => void>();

function readCustomMoods(): Mood[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MOODS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m): m is Mood => Boolean(m && typeof m.id === 'string' && typeof m.label === 'string'))
      .map((m) => ({ ...m, custom: true }))
      .filter((m) => !MOODS.some((b) => b.id === m.id));
  } catch {
    return [];
  }
}

let customMoods: Mood[] = readCustomMoods();
let snapshot: Mood[] = [...MOODS, ...customMoods];

function emit() {
  snapshot = [...MOODS, ...customMoods];
  listeners.forEach((fn) => fn());
}

/** Canonical client-side store for user-created moods (also mirrored to settings). */
export function getCustomMoods(): Mood[] {
  return customMoods;
}

export function setCustomMoods(next: Mood[]) {
  const clean = next
    .filter((m) => !MOODS.some((b) => b.id === m.id))
    .filter((m, i, arr) => arr.findIndex((o) => o.id === m.id) === i)
    .map((m) => ({ ...m, custom: true as const }));
  customMoods = clean;
  try {
    localStorage.setItem(CUSTOM_MOODS_KEY, JSON.stringify(clean));
  } catch {
    /* ignore */
  }
  emit();
  /* Mirror to workspace settings (best-effort; localStorage remains instant source). */
  void api.put('/settings/customMoods', { value: clean }).catch(() => undefined);
}

/** Hydrate from workspace settings on mount (server copy restores on other devices). */
export function hydrateCustomMoods(remote: unknown) {
  if (!Array.isArray(remote)) return;
  const parsed = remote
    .filter((m): m is Mood => Boolean(m && typeof m.id === 'string' && typeof m.label === 'string'))
    .map((m) => ({ ...m, custom: true }));
  if (parsed.length === 0 && customMoods.length > 0) return; // don't wipe local list
  const merged = [...customMoods];
  parsed.forEach((m) => {
    if (!merged.some((o) => o.id === m.id)) merged.push(m);
  });
  if (merged.length !== customMoods.length) setCustomMoods(merged);
}

export function subscribeCustomMoods(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getMoodSnapshot(): Mood[] {
  return snapshot;
}

export function allMoods(): Mood[] {
  return snapshot;
}

/** Reactive mood list for pickers and charts; custom changes re-render live. */
export function useMoods(): Mood[] {
  return useSyncExternalStore(subscribeCustomMoods, getMoodSnapshot, getMoodSnapshot);
}

export function moodById(id: string | null | undefined): Mood | null {
  if (!id) return null;
  return MOODS.find((m) => m.id === id) ?? customMoods.find((m) => m.id === id) ?? null;
}

/** Colour for a stored mood id (unknown/legacy ids → null, rendered as neutral). */
export function moodColor(id: string | null | undefined): string | null {
  return moodById(id)?.color ?? null;
}

export function moodOf(id: string | null | undefined): Mood | null {
  return moodById(id);
}

/** Build a stable id for a new custom mood label. */
export function makeCustomMoodId(label: string): string {
  const slug = label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  return `custom-${slug || Date.now().toString(36)}-${Date.now().toString(36).slice(-4)}`;
}
