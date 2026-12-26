import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { Mood } from '../lib/moods';

export type HorizonId =
  | 'home'
  | 'day'
  | 'week'
  | 'month'
  | 'year'
  | 'lifetime'
  | 'insights'
  | 'gallery'
  | 'journal'
  | 'settings'
  | 'pages'
  | 'finance'
  | 'media';

export type HorizonIcons = Partial<Record<HorizonId, string>>;

/** Curated mood themes — each defines coordinated light + dark variants via CSS. */
export const THEME_IDS = [
  'cream',
  'dawn',
  'ocean',
  'forest',
  'lavender',
  'rose',
  'warm-paper',
  'matcha',
  'dusk',
  'slate',
  'terracotta',
  'cloud',
] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** Optional low-contrast surface patterns (CSS-only). */
export const PATTERN_IDS = ['none', 'dots', 'lined', 'graph', 'grain', 'weave'] as const;
export type PatternId = (typeof PATTERN_IDS)[number];

export type Appearance = 'light' | 'dark';

/* ------------------------------------------------------------------ calendar pointers */

export type PointerCategory = 'trip' | 'milestone' | 'joy' | 'birthday' | 'event' | 'note';
export type PointerKind = 'single' | 'range';
export type SpotlightKind = 'milestone' | 'core' | 'accomplished' | 'loved';

export type PointerPhoto = {
  id: string;
  dataUrl: string;
  caption?: string;
  /** CSS object-position, e.g. "50% 30%" — crop/pan framing. */
  objectPosition?: string;
};

export type CalendarPointer = {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (same as start for singles)
  kind: PointerKind;
  category: PointerCategory;
  color?: string;
  notes?: string;
  /** First-class keepsake / core-memory styling. */
  spotlight?: boolean;
  spotlightKind?: SpotlightKind;
  photos?: PointerPhoto[]; // 1–3 when spotlighted
  createdAt: string;
  updatedAt: string;
  version: number;
};

/* ------------------------------------------------------------------ custom pages */

export type CustomPageTemplate = 'blank' | 'finances' | 'shopping' | 'medication' | 'business';

export type CustomBlockType =
  | 'notes'
  | 'checklist'
  | 'table'
  | 'reminders'
  | 'links'
  | 'amount'
  | 'tile'
  | 'coinJar';

export type ChecklistItem = { id: string; text: string; done: boolean };
export type TableRow = { id: string; key: string; value: string };
export type ReminderItem = { id: string; text: string; when?: string; done?: boolean };
export type LinkItem = { id: string; label: string; url: string };
export type AmountItem = { id: string; label: string; amount: number; kind?: 'budget' | 'spent' | 'income' };
export type TileItem = { id: string; label: string; color: string; emoji?: string; note?: string };

export type CustomPageBlock = {
  id: string;
  type: CustomBlockType;
  title?: string;
  notes?: string;
  items?: ChecklistItem[];
  rows?: TableRow[];
  reminders?: ReminderItem[];
  links?: LinkItem[];
  amounts?: AmountItem[];
  tiles?: TileItem[];
  color?: string;
  /** Link to a jar in `AppSettings.coinJars`, or inline jar fields when creating. */
  coinJarId?: string;
};

export type CustomPageSection = {
  id: string;
  title: string;
  blocks: CustomPageBlock[];
};

export type CustomPage = {
  id: string;
  title: string;
  icon: string;
  /** Preset default icon — used by Reset. */
  defaultIcon: string;
  /** Alias of template for the Create Page presets. */
  preset: CustomPageTemplate;
  template: CustomPageTemplate;
  /** Optional horizon/date tag, e.g. "2026-12" or "Q1". */
  horizonTag?: string;
  pinned?: boolean;
  archived?: boolean;
  sortOrder: number;
  /** Preferred sectioned structure. */
  sections: CustomPageSection[];
  /** Legacy flat blocks (migrated into sections on load). */
  blocks?: CustomPageBlock[];
  createdAt: string;
  updatedAt: string;
  /** Sync/version metadata ready for a backend. */
  version: number;
};

/* ------------------------------------------------------------------ finance */

export type FinanceHolding = {
  id: string;
  name: string;
  kind: 'stocks' | 'index' | 'cash' | 'other';
  current: number;
  target: number;
  note?: string;
};

export type FinanceExpense = {
  id: string;
  label: string;
  category: string;
  amount: number;
  month: string; // YYYY-MM
  note?: string;
};

export type FinancePlanItem = {
  id: string;
  label: string;
  kind: 'bill' | 'sinking' | 'tax' | 'debt' | 'goal' | 'other';
  amount: number;
  due?: string;
  note?: string;
  done?: boolean;
};

export type FinanceData = {
  holdings: FinanceHolding[];
  expenses: FinanceExpense[];
  plans: FinancePlanItem[];
  /** ISO 4217 currency for KPIs, ledgers, and coin jars (e.g. INR, USD). */
  currency?: string;
  updatedAt?: string;
  version: number;
};

/* ------------------------------------------------------------------ block wall (mental health) */

/** Polyomino / brick silhouettes for the Block Wall game. */
export type WallShape = 'bar' | 'square' | 'T' | 'L' | 'J' | 'S' | 'Z' | 'corner'
  /* legacy aliases — migrated on load */
  | 'brick' | 'tall' | 'wide' | 'round';

export type WallBlockType = {
  id: string;
  label: string;
  emoji: string;
  defaultEmoji: string;
  color: string;
  shape: WallShape;
};

export type WallPlacement = {
  id: string;
  typeId: string;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt: string;
  /** Grid column of the piece origin (0-based). */
  col?: number;
  /** Grid row from the bottom (0 = floor). */
  row?: number;
};

export type BlockWallData = {
  types: WallBlockType[];
  placements: WallPlacement[];
  version: number;
};

export type AppSettings = {
  /** `YYYY-MM-DD` — powers the happy-birthday greeting on the home page. */
  birthday?: string;
  horizonIcons?: HorizonIcons;
  /** Active mood theme id; applied as `data-theme` on `<html>`. */
  theme?: ThemeId;
  /** Light / dark polarity — also mirrored to localStorage `rr-mode`. */
  appearance?: Appearance;
  /** Optional surface pattern id — applied as `data-pattern` on `<html>`. */
  pattern?: PatternId;
  /** Which dashboard counter widgets are shown on Home (ids from `CounterWidgets.tsx`, display order). */
  widgets?: string[];
  /** Today's quote/joke, fetched at most once per calendar day (`date` = `YYYY-MM-DD`). */
  dailySpark?: DailySpark;
  /** ⭐-favorited quotes/jokes (newest first, capped in the UI at 100). */
  savedSparks?: SavedSpark[];
  /** 🖼️ Lifetime → Vision board: one card per life area (emoji, colour, target year, intention). */
  visionBoard?: VisionArea[];
  /** 🖼️ Vision board photo collages: areaId → up to 4 compressed JPEG data-URLs. */
  visionPhotos?: Record<string, string[]>;
  /** 🎡 Year Board wheel: slice levels (1–4) and freeform entries per life area. */
  visionWheel?: VisionWheelData;
  /** 🏔️ Lifetime → Milestones archive: manual items + yearly reflection notes. */
  milestoneArchive?: MilestoneArchiveData;
  /** 💭 Lifetime → Reflect tab text (was local draft-only before). */
  lifetimeReflect?: { values?: string; legacy?: string };
  /** 🎨 User-created moods (id, label, emoji, color, blurb). */
  customMoods?: Mood[];
  /** 📅 Month calendar range/single pointers (trips, spotlight events…). */
  calendarPointers?: CalendarPointer[];
  /** 📄 Freeform / templated custom pages (Finances, Shopping, Medication…). */
  customPages?: CustomPage[];
  /**
   * 📸 Photo-of-the-day framing metadata keyed by `YYYY-MM-DD`
   * (`scale`, `offsetX/Y`, `aspectRatio`, optional crop box).
   */
  photoFrames?: Record<string, import('../lib/photoFrame').PhotoFrame>;
  /** True when birthday was last filled from the connected account. */
  birthdaySynced?: boolean;
  /** 💰 First-class Finance page data. */
  finance?: FinanceData;
  /** 🧱 Health → Block Wall game. */
  blockWall?: BlockWallData;
  /** 🧩 User-created Today dashboard widgets. */
  hubCustomWidgets?: HubCustomWidget[];
  /** 🔔 Reminders & notification preferences. */
  reminders?: RemindersConfig;
  /** 🪙 Saving & spending coin jars (Finance + custom pages). */
  coinJars?: CoinJarsData;
  /** 💤 Sleep records keyed by local YYYY-MM-DD (tile line ↔ timeline). */
  sleepRecords?: SleepData;
  /** 📊 Year horizon progress widgets strip. */
  yearWidgets?: YearWidgetsConfig;
  /** 🎧 Media Shelves — Playlist, Movies, Series, Books, + custom. */
  mediaShelves?: MediaShelvesData;
  /** 🎵 Song of the day keyed by local YYYY-MM-DD. */
  songsOfDay?: Record<string, SongOfDay>;
};

/* ------------------------------------------------------------------ media shelves */

export type MediaShelfKind = 'playlist' | 'movies' | 'series' | 'books' | 'custom';

export type MediaShelfItem = {
  id: string;
  title: string;
  /** Artist / director / creator — optional. */
  subtitle?: string;
  /** External URL when the item is a link; empty = plain title entry. */
  url?: string;
  note?: string;
  /** Palette swatch id (yellow→blue spectrum) or raw CSS colour. */
  color?: string;
  /** Freeform status tag (e.g. Want / Watching / Done). */
  status?: string;
  rating?: number | null;
  createdAt: string;
  updatedAt: string;
};

export type MediaShelf = {
  id: string;
  kind: MediaShelfKind;
  title: string;
  emoji: string;
  /** Pin the whole shelf summary onto the Today dashboard. */
  pinned?: boolean;
  /** Item id featured as “Today’s pick”; null = none. */
  todayPickId?: string | null;
  /** Pin today’s pick card onto the Today dashboard. */
  pinTodayPick?: boolean;
  sortOrder: number;
  items: MediaShelfItem[];
};

export type MediaShelvesData = {
  shelves: MediaShelf[];
  version: number;
};

export type SongOfDay = {
  title: string;
  artist?: string;
  url?: string;
};

/** Warm cream → sage → sky → slate — readable in light & dark. */
export const MEDIA_PALETTE = [
  { id: 'butter', label: 'Butter', bg: '#f3e4b0', bgDark: '#5c4e28', fg: '#3d3418', fgDark: '#f7efd2' },
  { id: 'sage', label: 'Sage', bg: '#c9dbc8', bgDark: '#2f4638', fg: '#243528', fgDark: '#dce8db' },
  { id: 'mint', label: 'Mint', bg: '#b9d8d4', bgDark: '#2a4544', fg: '#1f3534', fgDark: '#d5ebe8' },
  { id: 'sky', label: 'Sky', bg: '#b7cce8', bgDark: '#2a3d56', fg: '#1e3048', fgDark: '#d6e4f5' },
  { id: 'cerulean', label: 'Cerulean', bg: '#9ebfe0', bgDark: '#27445f', fg: '#1a3348', fgDark: '#d0e4f4' },
  { id: 'slate', label: 'Slate', bg: '#8fa4c4', bgDark: '#2c3a52', fg: '#182338', fgDark: '#d5deec' },
] as const;

export type MediaPaletteId = (typeof MEDIA_PALETTE)[number]['id'];

export function mediaPaletteColors(id?: string | null): { bg: string; fg: string } {
  const swatch = MEDIA_PALETTE.find((p) => p.id === id) ?? MEDIA_PALETTE[0];
  const dark =
    typeof document !== 'undefined' &&
    (document.documentElement.dataset.appearance === 'dark' ||
      document.documentElement.dataset.scheme === 'dark');
  return dark ? { bg: swatch.bgDark, fg: swatch.fgDark } : { bg: swatch.bg, fg: swatch.fg };
}

function mediaId(prefix: string) {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${prefix}_${Date.now().toString(36)}`;
}

/** Stable starter shelves (ids fixed so empty settings don’t reshuffle every render). */
export const DEFAULT_MEDIA_SHELVES: MediaShelvesData = {
  version: 1,
  shelves: [
    { id: 'shelf_playlist', kind: 'playlist', title: 'Playlist', emoji: '🎧', sortOrder: 0, items: [], todayPickId: null, pinned: false, pinTodayPick: false },
    { id: 'shelf_movies', kind: 'movies', title: 'Movies', emoji: '🎬', sortOrder: 1, items: [], todayPickId: null, pinned: false, pinTodayPick: false },
    { id: 'shelf_series', kind: 'series', title: 'Series', emoji: '📺', sortOrder: 2, items: [], todayPickId: null, pinned: false, pinTodayPick: false },
    { id: 'shelf_books', kind: 'books', title: 'Books', emoji: '📚', sortOrder: 3, items: [], todayPickId: null, pinned: false, pinTodayPick: false },
  ],
};

export function defaultMediaShelves(): MediaShelvesData {
  return {
    version: DEFAULT_MEDIA_SHELVES.version,
    shelves: DEFAULT_MEDIA_SHELVES.shelves.map((s) => ({ ...s, items: [...s.items] })),
  };
}

export function normalizeMediaShelves(raw: unknown): MediaShelvesData {
  if (!raw || typeof raw !== 'object') return defaultMediaShelves();
  const data = raw as MediaShelvesData;
  if (!Array.isArray(data.shelves) || data.shelves.length === 0) return defaultMediaShelves();
  return {
    version: typeof data.version === 'number' ? data.version : 1,
    shelves: data.shelves.map((s, i) => ({
      id: s.id || mediaId('shelf'),
      kind: s.kind || 'custom',
      title: s.title || 'Shelf',
      emoji: s.emoji || '📌',
      pinned: Boolean(s.pinned),
      todayPickId: s.todayPickId ?? null,
      pinTodayPick: Boolean(s.pinTodayPick),
      sortOrder: typeof s.sortOrder === 'number' ? s.sortOrder : i,
      items: Array.isArray(s.items)
        ? s.items.map((it) => ({
            id: it.id || mediaId('item'),
            title: it.title || 'Untitled',
            subtitle: it.subtitle || '',
            url: it.url || '',
            note: it.note || '',
            color: it.color || 'butter',
            status: it.status || '',
            rating: it.rating ?? null,
            createdAt: it.createdAt || new Date().toISOString(),
            updatedAt: it.updatedAt || new Date().toISOString(),
          }))
        : [],
    })),
  };
}

/* ------------------------------------------------------------------ coin jars */

export type CoinJarMode = 'save' | 'spend';

export type CoinJarTxn = {
  id: string;
  /** Signed contribution toward jar balance (always positive amount logged). */
  amount: number;
  note?: string;
  at: string;
};

export type CoinJar = {
  id: string;
  title: string;
  mode: CoinJarMode;
  targetAmount: number;
  coinValue: number;
  currency: string;
  transactions: CoinJarTxn[];
  createdAt: string;
  updatedAt: string;
};

export type CoinJarsData = {
  jars: CoinJar[];
  version: number;
};

export const DEFAULT_COIN_JARS: CoinJarsData = { jars: [], version: 1 };

/* ------------------------------------------------------------------ sleep */

export type SleepNap = {
  id: string;
  /** Hour of day 0–24 (fractional ok). */
  startHour: number;
  endHour: number;
};

export type SleepRecord = {
  /** Local calendar day that owns this sleep (`YYYY-MM-DD`). */
  dateKey: string;
  /** Main sleep start hour (0–24). May be > endHour for overnight. */
  startHour: number;
  endHour: number;
  naps?: SleepNap[];
};

export type SleepData = {
  records: Record<string, SleepRecord>;
  version: number;
};

export const DEFAULT_SLEEP: SleepData = { records: {}, version: 1 };

/* ------------------------------------------------------------------ year widgets */

export type YearWidgetKind = 'coinJar' | 'sleep' | 'blockWall' | 'finance' | 'reading';

export type YearWidget = {
  id: string;
  kind: YearWidgetKind;
  pinned?: boolean;
  /** For coinJar widgets — which jar to summarize. */
  jarId?: string;
};

export type YearWidgetsConfig = {
  widgets: YearWidget[];
  version: number;
};

export const DEFAULT_YEAR_WIDGETS: YearWidgetsConfig = { widgets: [], version: 1 };

/* ------------------------------------------------------------------ hub custom widgets */

export type HubWidgetKind =
  | 'photo'
  | 'reading'
  | 'suggestions'
  | 'note'
  | 'playlist'
  | 'movies'
  | 'series'
  | 'mediaBooks';

export type HubCustomWidget = {
  id: string;
  kind: HubWidgetKind;
  title: string;
  /** Display order (lower first). */
  order: number;
  /** Approximate width: 1 = half, 2 = full row. */
  size: 1 | 2;
  photos?: { id: string; dataUrl: string; caption?: string }[];
  /** Book ids from /books to feature (empty = auto from READING / TO_READ). */
  bookIds?: string[];
  suggestions?: { id: string; text: string; pinned?: boolean }[];
  noteItems?: { id: string; text: string; done?: boolean }[];
  noteBody?: string;
  /** Optional media-shelf item ids to feature (empty = first items on that shelf). */
  mediaItemIds?: string[];
};

/* ------------------------------------------------------------------ reminders */

export type ReminderRepeat = 'once' | 'daily' | 'weekdays' | 'weekly';

export type CustomReminder = {
  id: string;
  label: string;
  /** HH:mm local */
  time: string;
  repeat: ReminderRepeat;
  enabled: boolean;
  /** For weekly: 0=Sun … 6=Sat */
  weekday?: number;
  /** ISO date for once */
  date?: string;
};

export type RemindersConfig = {
  /** Minutes before a planned time block to notify. 0 = off. */
  blockLeadMinutes: number;
  /** HH:mm digest of remaining to-dos; empty = off. */
  todosDigestTime: string;
  /** Quiet hours (HH:mm); notifications suppressed in this window. */
  quietStart: string;
  quietEnd: string;
  custom: CustomReminder[];
  /** Browser notification permission last known. */
  notifyPermission?: NotificationPermission | 'default';
  version: number;
};

export const DEFAULT_REMINDERS: RemindersConfig = {
  blockLeadMinutes: 10,
  todosDigestTime: '18:00',
  quietStart: '22:00',
  quietEnd: '07:00',
  custom: [],
  version: 1,
};

/** One card on the Lifetime → Vision board. */
export type VisionArea = {
  id: string;
  emoji: string;
  name: string;
  color: string;
  targetYear?: number | null;
  intention: string;
  /** ✅ "Already accomplished" — its photos flow into the Collage tab. */
  done?: boolean;
};

/** One piece of content pinned to a Year Board wheel slice (freeform, photo, link, checklist…). */
export type VisionEntry = {
  id: string;
  kind: 'note' | 'vision' | 'quote' | 'link' | 'check' | 'photo' | 'chip';
  text: string;
  url?: string;
  done?: boolean;
  color?: string;
};

/** Persisted wheel state: level per area id + all pinned entries per area id. */
export type VisionWheelData = {
  levels?: Record<string, number>;
  entries?: Record<string, VisionEntry[]>;
};

/** One manually added item in Lifetime → Milestones yearly review. */
export type ArchiveItem = {
  id: string;
  text: string;
  achieved: boolean;
  /** ISO date — completion date for achieved items, added date otherwise. */
  date: string;
};

/** Year-keyed manual milestone items and "what to improve next year" notes. */
export type MilestoneArchiveData = {
  manual?: Record<string, ArchiveItem[]>;
  improve?: Record<string, string>;
};

export type SparkKind = 'quote' | 'joke';
export type DailySpark = { date: string; kind: SparkKind; text: string; by: string };
export type SavedSpark = DailySpark & { savedAt: string };

/** Picker metadata: display name + the palette's three gradient stops (for the preview strip). */
export const THEMES: { id: ThemeId; name: string; emoji: string; stops: [string, string, string] }[] = [
  { id: 'cream', name: 'Cream', emoji: '🥛', stops: ['#fbf9f5', '#f6f1e9', '#f1eadd'] },
  { id: 'dawn', name: 'Dawn', emoji: '🌅', stops: ['#fff4ea', '#ffe6d4', '#ffdcd0'] },
  { id: 'ocean', name: 'Ocean', emoji: '🌊', stops: ['#f0f8ff', '#dcefff', '#cfe4ff'] },
  { id: 'forest', name: 'Forest', emoji: '🌲', stops: ['#f1f8f0', '#dceedd', '#cfe6d3'] },
  { id: 'lavender', name: 'Lavender', emoji: '💜', stops: ['#f5f1fd', '#e7def9', '#ddd2f6'] },
  { id: 'rose', name: 'Rose', emoji: '🌹', stops: ['#fff1f5', '#ffe1ea', '#ffd3e0'] },
  { id: 'warm-paper', name: 'Warm Paper', emoji: '📜', stops: ['#faf6ef', '#f3ebe0', '#ebe1d2'] },
  { id: 'matcha', name: 'Matcha', emoji: '🍵', stops: ['#f4f7f0', '#e4edd9', '#d5e4c8'] },
  { id: 'dusk', name: 'Dusk', emoji: '🌆', stops: ['#f6f0f4', '#ebe0ea', '#e0d0e2'] },
  { id: 'slate', name: 'Slate', emoji: '🪨', stops: ['#f2f4f6', '#e4e9ee', '#d5dde5'] },
  { id: 'terracotta', name: 'Terracotta', emoji: '🧱', stops: ['#faf3ee', '#f0e2d6', '#e6d1c0'] },
  { id: 'cloud', name: 'Cloud', emoji: '☁️', stops: ['#f5f7fa', '#e8eef5', '#dce6f0'] },
];

export const PATTERNS: { id: PatternId; name: string; hint: string }[] = [
  { id: 'none', name: 'None', hint: 'Clean surfaces' },
  { id: 'dots', name: 'Dot Grid', hint: 'Soft dotted field' },
  { id: 'lined', name: 'Lined Paper', hint: 'Gentle horizontal rules' },
  { id: 'graph', name: 'Graph Grid', hint: 'Quiet graph paper' },
  { id: 'grain', name: 'Soft Grain', hint: 'Whisper noise texture' },
  { id: 'weave', name: 'Botanical / Diagonal Weave', hint: 'Subtle diagonal hatch' },
];

/** Fallback emoji when the user hasn't customised one. */
export const DEFAULT_HORIZON_ICONS: Record<HorizonId, string> = {
  home: '🏠',
  day: '☀️',
  week: '🗓️',
  month: '🌙',
  year: '🌱',
  lifetime: '♾️',
  insights: '📊',
  gallery: '📷',
  journal: '📓',
  settings: '⚙️',
  pages: '📄',
  finance: '💰',
  media: '🎧',
};

export const POINTER_CATEGORIES: { id: PointerCategory; label: string; emoji: string; color: string }[] = [
  { id: 'trip', label: 'Trip', emoji: '✈️', color: '#5b8def' },
  { id: 'milestone', label: 'Milestone', emoji: '🏔️', color: '#d9a441' },
  { id: 'joy', label: 'Joy', emoji: '✨', color: '#d478b8' },
  { id: 'birthday', label: 'Birthday', emoji: '🎂', color: '#e8735a' },
  { id: 'event', label: 'Event', emoji: '📌', color: '#3eb89f' },
  { id: 'note', label: 'Note', emoji: '📝', color: '#8b6fd6' },
];

export const SPOTLIGHT_KINDS: { id: SpotlightKind; label: string; emoji: string }[] = [
  { id: 'milestone', label: 'Milestone', emoji: '⭐' },
  { id: 'core', label: 'Core Memory', emoji: '💫' },
  { id: 'accomplished', label: 'Accomplished', emoji: '🏆' },
  { id: 'loved', label: 'Loved It', emoji: '💛' },
];

export const PAGE_TEMPLATES: {
  id: CustomPageTemplate;
  name: string;
  icon: string;
  blurb: string;
}[] = [
  { id: 'blank', name: 'Blank page', icon: '📄', blurb: 'Start from scratch with any blocks you need.' },
  { id: 'finances', name: 'Finances', icon: '💰', blurb: 'Budgets, accounts, and money notes.' },
  { id: 'shopping', name: 'Shopping', icon: '🛒', blurb: 'Lists, stores, and things to pick up.' },
  { id: 'medication', name: 'Medication', icon: '💊', blurb: 'Doses, schedules, and reminders.' },
  { id: 'business', name: 'Business Ideas', icon: '💡', blurb: 'Concepts, links, and next steps.' },
];

export function useSettings() {
  return useQuery<AppSettings>({
    queryKey: ['settings'],
    queryFn: () => api.get('/settings'),
  });
}

/** Merges stored overrides over the defaults. */
export function useHorizonIcons(): Record<HorizonId, string> {
  const { data } = useSettings();
  return { ...DEFAULT_HORIZON_ICONS, ...(data?.horizonIcons ?? {}) };
}

export function useSaveSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value }: { key: keyof AppSettings; value: unknown }) =>
      api.put(`/settings/${key}`, { value }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }),
  });
}

/** Optimistic helper: rewrite a whole settings array key (pointers / pages). */
export function useSaveSettingList<T>() {
  const qc = useQueryClient();
  const save = useSaveSetting();
  return {
    save,
    replace(key: keyof AppSettings, value: T[], opts?: { onSuccess?: () => void; onError?: () => void }) {
      qc.setQueryData<AppSettings>(['settings'], (prev) => ({ ...(prev ?? {}), [key]: value }));
      save.mutate(
        { key, value },
        {
          onSuccess: opts?.onSuccess,
          onError: () => {
            qc.invalidateQueries({ queryKey: ['settings'] });
            opts?.onError?.();
          },
        },
      );
    },
  };
}
