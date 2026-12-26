import { InfoTooltip } from '../../components/InfoTooltip';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Icon } from '../../components/Icon';
import { RichTextarea } from '../../components/RichTextarea';
import { BLOCK_EMOJI, type DailyEntry, type Part, type Task, type TimeBlock } from './types';

/* ---------------------------------------------------------------------- */
/* The supporting widgets under the sky hero: they swap with the time of    */
/* day (morning = plan the day, evening = wind down) — always real data.    */
/* ---------------------------------------------------------------------- */

interface CommonProps {
  date: string;
  delay?: number;
}

function Card({ title, icon, action, delay = 0, children }: { title: string; icon: Parameters<typeof Icon>[0]['name']; action?: React.ReactNode; delay?: number; children: React.ReactNode }) {
  return (
    <motion.section
      className="bento-card"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="bento-head">
        <h2 className="bento-title">
          <span className="icon-chip icon-chip-plans">
            <Icon name={icon} size={15} strokeWidth={2.2} />
          </span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

export interface DayWidgetsProps extends CommonProps {
  part: Part;
  tasks: Task[];
  carryOver: Task[];
  blocks: TimeBlock[];
  tomorrow: Task[];
  tomorrowDate: string;
  entryDraft: DailyEntry;
  onPatchTask: (task: Task) => void;
  onPatchEntry: (patch: Partial<DailyEntry>) => void;
}

export function DayWidgets({
  part,
  carryOver,
  blocks,
  tomorrow,
  tomorrowDate,
  entryDraft,
  onPatchEntry,
}: DayWidgetsProps) {
  const evening = part === 'evening' || part === 'night';

  if (!evening) {
    /* Morning checklist lives in SkyHero “Today’s rhythm” — avoid duplicating it here. */
    return (
      <Card
        title="Time blocks"
        icon="clock"
        delay={0.06}
        action={
          <Link className="bento-link" to="/week/current">
            Week grid <Icon name="chevron-right" size={13} strokeWidth={2.4} />
          </Link>
        }
      >
        {blocks.length === 0 ? (
          <div className="empty-note">
            No time blocks for today yet.
            {carryOver.length > 0 && (
              <span className="muted"> · {carryOver.length} unfinished from earlier days</span>
            )}
          </div>
        ) : (
          <div className="milestone-list">
            {blocks.map((b) => (
              <div className="widget-row" key={b.id}>
                <span aria-hidden="true">{BLOCK_EMOJI[b.category]}</span>
                <span className="widget-row-time">
                  {b.startTime}
                  {b.endTime ? `–${b.endTime}` : ''}
                </span>
                <span className="widget-row-title">
                  {b.kind === 'PLANNED' ? 'Planned · ' : ''}
                  {b.title}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    );
  }

  return (
    <>
      <Card title="Wind-down reflection" icon="journal" delay={0.06}>
        <div className="field">
          <label>A moment worth remembering</label>
          <RichTextarea
            rows={3}
            value={entryDraft.memory}
            onChange={(v) => onPatchEntry({ memory: v })}
            placeholder="What made today good?"
            ariaLabel="A moment worth remembering"
          />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label>One thing I learned</label>
          <RichTextarea
            rows={3}
            value={entryDraft.learned}
            onChange={(v) => onPatchEntry({ learned: v })}
            placeholder="What will you carry into tomorrow?"
            ariaLabel="One thing I learned"
          />
        </div>
        <div className="bento-footnote"><InfoTooltip content="Saved automatically — also collected in your Journal." /></div>
      </Card>

      <Card
        title="Tomorrow"
        icon="arrow-up"
        delay={0.18}
        action={
          <Link className="bento-link" to={`/day/${tomorrowDate}`}>
            Plan tomorrow <Icon name="chevron-right" size={13} strokeWidth={2.4} />
          </Link>
        }
      >
        {tomorrow.length === 0 ? (
          <div className="empty-note">Tomorrow is a blank page.</div>
        ) : (
          <div className="milestone-list">
            {tomorrow.slice(0, 5).map((t) => (
              <div className="widget-row" key={t.id}>
                <span aria-hidden="true" className="widget-dot">
                  {t.status === 'DONE' ? <Icon name="check" size={13} strokeWidth={3} /> : null}
                </span>
                <span className="widget-row-title">{t.title}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
