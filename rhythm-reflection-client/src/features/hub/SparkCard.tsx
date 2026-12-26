import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { Icon } from '../../components/Icon';
import { useSaveSetting, useSettings, type AppSettings, type SavedSpark } from '../../api/settings';

/* ---------------------------------------------------------------------- */
/* Daily spark: one quote/joke per day (bundled fallback, fetched at most   */
/* once per calendar day, persisted in settings so it rides the backup),    */
/* with ⭐ favorites and a saved list overlay.                              */
/* ---------------------------------------------------------------------- */

type Spark = { kind: 'quote' | 'joke'; text: string; by: string };

const FALLBACK_QUOTES: Spark[] = [
  { kind: 'quote', text: 'The secret of getting ahead is getting started.', by: '— Mark Twain' },
  { kind: 'quote', text: 'It does not matter how slowly you go as long as you do not stop.', by: '— Confucius' },
  { kind: 'quote', text: 'What we do every day matters more than what we do once in a while.', by: '— Gretchen Rubin' },
  { kind: 'quote', text: 'Well done is better than well said.', by: '— Benjamin Franklin' },
  { kind: 'quote', text: 'The journey of a thousand miles begins with a single step.', by: '— Lao Tzu' },
  { kind: 'quote', text: 'You don’t have to be great to start, but you have to start to be great.', by: '— Zig Ziglar' },
  { kind: 'quote', text: 'Fall in love with the process, and the results will come.', by: '— Eric Thomas' },
  { kind: 'quote', text: 'Discipline is choosing between what you want now and what you want most.', by: '— Abraham Lincoln' },
  { kind: 'quote', text: 'Reflection turns experience into insight.', by: '— John C. Maxwell' },
  { kind: 'quote', text: 'An unexamined life is not worth living.', by: '— Socrates' },
  { kind: 'quote', text: 'How we spend our days is, of course, how we spend our lives.', by: '— Annie Dillard' },
  { kind: 'quote', text: 'Small steps every day add up to big changes.', by: '— Rhythm & Reflection' },
];

const FALLBACK_JOKES: Spark[] = [
  { kind: 'joke', text: 'Why do programmers prefer dark mode? Because light attracts bugs.', by: '— joke of the day' },
  { kind: 'joke', text: 'Why did the scarecrow get a promotion? Because he was outstanding in his field.', by: '— joke of the day' },
  { kind: 'joke', text: 'What do you call a bear with no teeth? A gummy bear.', by: '— joke of the day' },
  { kind: 'joke', text: 'Why don’t scientists trust atoms? Because they make up everything.', by: '— joke of the day' },
  { kind: 'joke', text: 'What did the ocean say to the beach? Nothing, it just waved.', by: '— joke of the day' },
  { kind: 'joke', text: 'Why did the math book look sad? Because it had too many problems.', by: '— joke of the day' },
  { kind: 'joke', text: 'What do you call a dog that does magic? A labracadabrador.', by: '— joke of the day' },
  { kind: 'joke', text: 'Why was the calendar looking forward to retirement? Because it finally had some free days.', by: '— joke of the day' },
  { kind: 'joke', text: 'What did one wall say to the other? I’ll meet you at the corner.', by: '— joke of the day' },
  { kind: 'joke', text: 'Why did the bicycle fall over? Because it was two-tired.', by: '— joke of the day' },
  { kind: 'joke', text: 'How does a penguin build its house? Igloos it together.', by: '— joke of the day' },
  { kind: 'joke', text: 'What do you call a lazy kangaroo? A pouch potato.', by: '— joke of the day' },
];

function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

export function SparkCard({ today }: { today: string }) {
  const qc = useQueryClient();
  const { data: settings, isError: settingsError } = useSettings();
  const saveSetting = useSaveSetting();

  const doy = dayOfYear(new Date(`${today}T12:00:00`));
  const isJokeDay = doy % 2 === 0;
  const fallbackSpark = isJokeDay ? FALLBACK_JOKES[doy % FALLBACK_JOKES.length] : FALLBACK_QUOTES[doy % FALLBACK_QUOTES.length];

  const [spark, setSpark] = useState<Spark>(fallbackSpark);

  // One fetch attempt per day: read the stored spark through a ref so later
  // `/settings` refetches (theme, widgets, …) never abort an in-flight fetch.
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  const settingsReady = settings !== undefined || settingsError;
  const sparkFetchedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!settingsReady) return; // wait for /settings before deciding
    const stored = settingsRef.current?.dailySpark;
    if (stored?.date === today) {
      setSpark({ kind: stored.kind, text: stored.text, by: stored.by });
      return;
    }
    if (sparkFetchedFor.current === today) return;
    sparkFetchedFor.current = today;
    setSpark(fallbackSpark);
    let alive = true;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 5000);
    (async () => {
      let next: Spark = fallbackSpark;
      try {
        if (isJokeDay) {
          const res = await fetch('https://icanhazdadjoke.com/', {
            headers: { Accept: 'application/json' },
            signal: ctrl.signal,
          });
          const data = await res.json();
          if (data?.joke) next = { kind: 'joke', text: data.joke, by: '— joke of the day' };
        } else {
          const res = await fetch('https://dummyjson.com/quotes/random', { signal: ctrl.signal });
          const data = await res.json();
          if (data?.quote) next = { kind: 'quote', text: data.quote, by: data.author ? `— ${data.author}` : '' };
        }
      } catch {
        /* offline or blocked — the bundled fallback stays */
      } finally {
        window.clearTimeout(timer);
      }
      if (!alive) return;
      setSpark(next);
      saveSetting.mutate({ key: 'dailySpark', value: { date: today, ...next } });
    })();
    return () => {
      alive = false;
      ctrl.abort();
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsReady, today, isJokeDay]);

  /* ---------- ⭐ favorites ---------- */
  const savedSparks: SavedSpark[] = settings?.savedSparks ?? [];
  const isSparkSaved = savedSparks.some((s) => s.text === spark.text);
  const [sparkListOpen, setSparkListOpen] = useState(false);

  const persistSaved = (next: SavedSpark[]) => {
    // optimistic — flip the list immediately, roll back if the save fails
    qc.setQueryData<AppSettings>(['settings'], (old) => ({ ...(old ?? {}), savedSparks: next }));
    saveSetting.mutate(
      { key: 'savedSparks', value: next },
      {
        onError: () => {
          qc.invalidateQueries({ queryKey: ['settings'] });
          toast.error('Could not save your favorite');
        },
      },
    );
  };

  const toggleSaveSpark = () => {
    const next: SavedSpark[] = isSparkSaved
      ? savedSparks.filter((s) => s.text !== spark.text)
      : [{ date: today, kind: spark.kind, text: spark.text, by: spark.by, savedAt: new Date().toISOString() }, ...savedSparks].slice(0, 100);
    persistSaved(next);
    if (!isSparkSaved) toast.success('Kept in your favorites');
  };

  const removeSavedSpark = (target: SavedSpark) => persistSaved(savedSparks.filter((s) => s.savedAt !== target.savedAt));

  useEffect(() => {
    if (!sparkListOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSparkListOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sparkListOpen]);

  const [expanded, setExpanded] = useState(() => {
    try {
      return localStorage.getItem('rr-spark-open') !== '0';
    } catch {
      return true;
    }
  });

  const toggleExpanded = () => {
    setExpanded((v) => {
      const next = !v;
      try {
        localStorage.setItem('rr-spark-open', next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  return (
    <>
      <div className={`sky-spark ${expanded ? 'expanded' : 'collapsed'}`} aria-label={spark.kind === 'joke' ? 'Joke of the day' : 'Quote of the day'}>
        <div className="sky-spark-top">
          <button type="button" className="sky-spark-toggle" aria-expanded={expanded} onClick={toggleExpanded}>
            <Icon name="sparkles" size={14} strokeWidth={2.2} />
            <span className="sky-card-title">
              {spark.kind === 'joke' ? 'Joke of the day' : 'Quote of the day'}
            </span>
            <Icon name={expanded ? 'chevron-down' : 'chevron-right'} size={13} strokeWidth={2.2} />
          </button>
          {expanded && (
            <span className="sky-spark-actions">
              <button
                type="button"
                className={`hero-spark-fav ${isSparkSaved ? 'on' : ''}`}
                aria-pressed={isSparkSaved}
                aria-label={isSparkSaved ? 'Remove from your favorites' : `Favorite this ${spark.kind}`}
                title={isSparkSaved ? 'Saved — tap to remove' : 'Keep this one for later'}
                onClick={toggleSaveSpark}
              >
                <Icon name="check-circle" size={16} strokeWidth={2} />
              </button>
              <button type="button" className="hero-spark-saved" onClick={() => setSparkListOpen(true)}>
                Saved{savedSparks.length > 0 && <span className="hero-spark-count">{savedSparks.length}</span>}
              </button>
            </span>
          )}
        </div>
        {expanded && (
          <>
            <span className="sky-spark-text">{spark.text}</span>
            {spark.by && <span className="sky-spark-by">{spark.by}</span>}
          </>
        )}
      </div>

      <AnimatePresence>
        {sparkListOpen && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSparkListOpen(false)}
          >
            <motion.div
              className="modal spark-modal"
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 10, opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label="Saved quotes and jokes"
            >
              <div className="spark-modal-head">
                <h2>Saved quotes &amp; jokes</h2>
                <button type="button" className="spark-close" aria-label="Close" onClick={() => setSparkListOpen(false)}>
                  <Icon name="close" size={16} strokeWidth={2.2} />
                </button>
              </div>
              <div className="spark-list">
                {savedSparks.length === 0 && (
                  <div className="empty-note">Nothing saved yet — tap the check on the spark card to keep a quote or joke.</div>
                )}
                {savedSparks.map((s) => (
                  <div className="spark-item" key={s.savedAt}>
                    <div className="spark-item-meta">
                      <span>{s.kind === 'joke' ? 'Joke' : 'Quote'}</span>
                      <span>
                        {new Date(`${s.date}T00:00:00`).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="spark-item-text">{s.text}</p>
                    {s.by && <div className="spark-item-by">{s.by}</div>}
                    <button type="button" className="spark-item-del" onClick={() => removeSavedSpark(s)}>
                      <Icon name="trash" size={13} strokeWidth={2.2} /> Remove
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
