import { InfoTooltip } from '../../components/InfoTooltip';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { TopBar } from '../../components/TopBar';
import { Icon } from '../../components/Icon';
import { EmptyState, EmptyAction } from '../../components/EmptyState';
import { api } from '../../api/client';
import { moodOf } from '../../lib/moods';
import { todayISO } from '../../api/dates';

/* ------------------------------------------------------------------ types */

/** One row from `GET /daily-entries?from&to` — real reflections, nothing faked. */
type EntryRow = {
  id: string;
  entryDate: string;
  memory: string;
  learned: string;
  mood: string | null;
  moodNote: string | null;
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad2 = (n: number) => String(n).padStart(2, '0');
const dayOf = (iso: string) => iso.slice(0, 10);

/** The reflection text is plain text in the DB, but may contain line breaks. */
function Paragraph({ text }: { text: string }) {
  const value = text.trim();
  if (!value) return null;
  return <p className="journal-text">{value}</p>;
}

/* ================================================================ page */

export function JournalPage() {
  const now = new Date();
  const [month, setMonth] = useState({ y: now.getFullYear(), m: now.getMonth() });

  const lastDay = new Date(month.y, month.m + 1, 0).getDate();
  const from = `${month.y}-${pad2(month.m + 1)}-01`;
  const to = `${month.y}-${pad2(month.m + 1)}-${pad2(lastDay)}`;

  const { data, isLoading } = useQuery<EntryRow[]>({
    queryKey: ['daily-entries-range', from, to],
    queryFn: () => api.get(`/daily-entries?from=${from}&to=${to}`),
  });

  const entries = useMemo(
    () => [...(data ?? [])].sort((a, b) => (a.entryDate < b.entryDate ? 1 : -1)),
    [data],
  );
  const written = entries.filter((e) => e.memory.trim() || e.learned.trim() || e.mood);

  const step = (delta: number) => {
    const d = new Date(month.y, month.m + delta, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  };

  const today = todayISO();

  return (
    <>
      <TopBar title="Journal" />
      <div className="content" onKeyDown={onKey} tabIndex={-1}>
        <div className="page-header">
          <div>
            <div className="page-kicker page-kicker-journal">
              <Icon name="journal" size={13} strokeWidth={2.2} /> Journal
            </div>
            <h1 className="page-title page-title-row">Reflections<InfoTooltip content="Every memory and lesson you’ve written down, newest first — tap one to open that day." /></h1>
          </div>
          <div className="page-nav">
            <span className="sticker-badge sticker-journal">{written.length} written</span>
          </div>
        </div>

        {/* month picker */}
        <div className="gallery-monthbar">
          <button type="button" className="gallery-nav" aria-label="Previous month" onClick={() => step(-1)}>
            <Icon name="chevron-left" size={16} strokeWidth={2.2} />
          </button>
          <div className="gallery-monthlabel">
            {MONTHS[month.m]} {month.y}
          </div>
          <button
            type="button"
            className="gallery-nav"
            aria-label="Next month"
            onClick={() => step(1)}
            disabled={month.y === now.getFullYear() && month.m === now.getMonth()}
          >
            <Icon name="chevron-right" size={16} strokeWidth={2.2} />
          </button>
        </div>

        {isLoading ? (
          <div className="empty-note">Loading reflections…</div>
        ) : written.length === 0 ? (
          <EmptyState
            scene="bookshelf"
            title="Nothing written this month yet"
            action={<EmptyAction to="/day/today">Open today's page</EmptyAction>}
          >
            Reflections are written on a day page — the evening check-in asks for one memory and one
            thing you learned. They'll collect here automatically.
          </EmptyState>
        ) : (
          <ol className="journal-list">
            {entries.map((entry) => {
              const hasContent = entry.memory.trim() || entry.learned.trim() || entry.mood;
              if (!hasContent) return null;
              const d = new Date(`${dayOf(entry.entryDate)}T00:00:00`);
              const mood = moodOf(entry.mood);
              const isToday = dayOf(entry.entryDate) === today;
              return (
                <motion.li
                  key={entry.id}
                  className="journal-card"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Link className="journal-date" to={`/day/${dayOf(entry.entryDate)}`}>
                    <span className="journal-day">{d.getDate()}</span>
                    <span className="journal-weekday">{WEEKDAYS[d.getDay()]}</span>
                    {isToday && <span className="journal-today-dot" aria-label="Today" />}
                  </Link>

                  <div className="journal-body">
                    <div className="journal-meta">
                      {mood && (
                        <span className="journal-mood" style={{ ['--mood' as string]: mood.color }}>
                          <span aria-hidden="true">{mood.emoji}</span> {mood.label}
                        </span>
                      )}
                      {entry.moodNote?.trim() && <span className="journal-mood-note">{entry.moodNote.trim()}</span>}
                    </div>

                    {entry.memory.trim() && (
                      <div className="journal-block">
                        <span className="journal-label">
                          <Icon name="sparkles" size={12} strokeWidth={2.2} /> Memory
                        </span>
                        <Paragraph text={entry.memory} />
                      </div>
                    )}
                    {entry.learned.trim() && (
                      <div className="journal-block">
                        <span className="journal-label">
                          <Icon name="compass" size={12} strokeWidth={2.2} /> Learned
                        </span>
                        <Paragraph text={entry.learned} />
                      </div>
                    )}
                  </div>

                  <Link className="journal-open" to={`/day/${dayOf(entry.entryDate)}`} aria-label={`Open ${dayOf(entry.entryDate)}`}>
                    <Icon name="chevron-right" size={16} strokeWidth={2.2} />
                  </Link>
                </motion.li>
              );
            })}
          </ol>
        )}
      </div>
    </>
  );
}
