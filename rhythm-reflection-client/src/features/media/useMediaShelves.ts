import { useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import {
  normalizeMediaShelves,
  useSaveSetting,
  useSettings,
  type MediaShelf,
  type MediaShelfItem,
  type MediaShelfKind,
  type MediaShelvesData,
  type SongOfDay,
} from '../../api/settings';

function newId(prefix: string) {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${prefix}_${Date.now().toString(36)}`;
}

/** Media Shelves + Song of the Day — settings-backed, local-first. */
export function useMediaShelves() {
  const { data: settings } = useSettings();
  const save = useSaveSetting();
  const data = useMemo(() => normalizeMediaShelves(settings?.mediaShelves), [settings?.mediaShelves]);
  const songs = settings?.songsOfDay ?? {};

  const persist = useCallback(
    (next: MediaShelvesData, msg?: string) => {
      save.mutate(
        { key: 'mediaShelves', value: next },
        {
          onSuccess: () => msg && toast.success(msg),
          onError: () => toast.error('Could not save media shelves'),
        },
      );
    },
    [save],
  );

  const persistSongs = useCallback(
    (next: Record<string, SongOfDay>, msg?: string) => {
      save.mutate(
        { key: 'songsOfDay', value: next },
        {
          onSuccess: () => msg && toast.success(msg),
          onError: () => toast.error('Could not save song of the day'),
        },
      );
    },
    [save],
  );

  const patchShelf = useCallback(
    (id: string, upd: Partial<MediaShelf>, msg?: string) => {
      persist(
        {
          ...data,
          shelves: data.shelves.map((s) => (s.id === id ? { ...s, ...upd } : s)),
        },
        msg,
      );
    },
    [data, persist],
  );

  const addShelf = useCallback(
    (title: string, emoji = '📌', kind: MediaShelfKind = 'custom') => {
      const shelf: MediaShelf = {
        id: newId('shelf'),
        kind,
        title: title.trim() || 'New shelf',
        emoji,
        sortOrder: data.shelves.length,
        items: [],
        todayPickId: null,
        pinned: false,
        pinTodayPick: false,
      };
      persist({ ...data, shelves: [...data.shelves, shelf] }, `${shelf.title} added`);
      return shelf.id;
    },
    [data, persist],
  );

  const removeShelf = useCallback(
    (id: string) => {
      persist(
        {
          ...data,
          shelves: data.shelves
            .filter((s) => s.id !== id)
            .map((s, i) => ({ ...s, sortOrder: i })),
        },
        'Shelf removed',
      );
    },
    [data, persist],
  );

  const addItem = useCallback(
    (shelfId: string, draft: Partial<MediaShelfItem>) => {
      const now = new Date().toISOString();
      const item: MediaShelfItem = {
        id: newId('item'),
        title: (draft.title || 'Untitled').trim(),
        subtitle: draft.subtitle?.trim() || '',
        url: draft.url?.trim() || '',
        note: draft.note?.trim() || '',
        color: draft.color || 'butter',
        status: draft.status?.trim() || '',
        rating: draft.rating ?? null,
        createdAt: now,
        updatedAt: now,
      };
      persist({
        ...data,
        shelves: data.shelves.map((s) =>
          s.id === shelfId ? { ...s, items: [item, ...s.items] } : s,
        ),
      });
      return item.id;
    },
    [data, persist],
  );

  const patchItem = useCallback(
    (shelfId: string, itemId: string, upd: Partial<MediaShelfItem>) => {
      const now = new Date().toISOString();
      persist({
        ...data,
        shelves: data.shelves.map((s) =>
          s.id !== shelfId
            ? s
            : {
                ...s,
                items: s.items.map((it) =>
                  it.id === itemId ? { ...it, ...upd, updatedAt: now } : it,
                ),
              },
        ),
      });
    },
    [data, persist],
  );

  const removeItem = useCallback(
    (shelfId: string, itemId: string) => {
      persist({
        ...data,
        shelves: data.shelves.map((s) =>
          s.id !== shelfId
            ? s
            : {
                ...s,
                items: s.items.filter((it) => it.id !== itemId),
                todayPickId: s.todayPickId === itemId ? null : s.todayPickId,
              },
        ),
      });
    },
    [data, persist],
  );

  const getSong = useCallback((dateKey: string): SongOfDay => songs[dateKey] ?? { title: '' }, [songs]);

  const setSong = useCallback(
    (dateKey: string, song: SongOfDay) => {
      const next = { ...songs };
      const cleaned: SongOfDay = {
        title: song.title.trim(),
        artist: song.artist?.trim() || undefined,
        url: song.url?.trim() || undefined,
      };
      if (!cleaned.title && !cleaned.artist && !cleaned.url) delete next[dateKey];
      else next[dateKey] = cleaned;
      persistSongs(next);
    },
    [songs, persistSongs],
  );

  return {
    data,
    shelves: data.shelves,
    persist,
    patchShelf,
    addShelf,
    removeShelf,
    addItem,
    patchItem,
    removeItem,
    getSong,
    setSong,
  };
}
