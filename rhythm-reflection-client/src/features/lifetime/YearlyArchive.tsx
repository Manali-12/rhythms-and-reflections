import { InfoTooltip } from '../../components/InfoTooltip';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '../../api/client';
import { useAllMilestones, type MilestoneRow as MilestoneRecord } from '../../api/insights';
import type { ArchiveItem } from '../../api/settings';
import { Icon } from '../../components/Icon';
import { RichTextarea } from '../../components/RichTextarea';
import { usePersistedSettingObject } from './VisionBoard';

type ArchiveEntry = {
  id: string;
  text: string;
  date: string | null;
  manual: boolean;
  milestone?: MilestoneRecord;
};

const fmtDate = (d?: string | null) =>
  d ? new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/** A compact two-column view of all milestones grouped by year. */
export function YearlyArchive() {
  const qc = useQueryClient();
  const { data: allMilestones = [], isLoading } = useAllMilestones();
  const { value: archive, set: setArchive } = usePersistedSettingObject('milestoneArchive', {
    manual: {} as Record<string, ArchiveItem[]>,
    improve: {} as Record<string, string>,
  });
  const currentYear = String(new Date().getFullYear());
  const [openYears, setOpenYears] = useState<Record<string, boolean>>({ [currentYear]: true });
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [achievedFlags, setAchievedFlags] = useState<Record<string, boolean>>({});

  const byYear = useMemo(() => {
    const out: Record<string, MilestoneRecord[]> = {};
    allMilestones.forEach((m) => {
      if (m.horizon !== 'YEAR' || !m.periodDate) return;
      const y = m.periodDate.slice(0, 4);
      (out[y] ??= []).push(m);
    });
    return out;
  }, [allMilestones]);

  const years = useMemo(() => {
    const set = new Set<string>([currentYear]);
    Object.keys(byYear).forEach((y) => set.add(y));
    Object.keys(archive.manual ?? {}).forEach((y) => set.add(y));
    Object.keys(archive.improve ?? {}).forEach((y) => set.add(y));
    return [...set].sort((a, b) => Number(b) - Number(a));
  }, [byYear, archive, currentYear]);

  const carryMilestone = useMutation({
    mutationFn: ({ id, nextYear }: { id: string; nextYear: number }) =>
      api.patch(`/milestones/${id}`, { periodDate: `${nextYear}-01-01` }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['milestones'] });
      qc.invalidateQueries({ queryKey: ['milestones-all'] });
      toast.success('Moved to next year →');
    },
    onError: () => toast.error('Could not move that milestone'),
  });

  const moveToNextYear = (year: string, entry: ArchiveEntry) => {
    const nextYear = Number(year) + 1;
    if (!entry.manual && entry.milestone) {
      carryMilestone.mutate({ id: entry.milestone.id, nextYear });
      return;
    }
    setArchive((prev) => {
      const manual = { ...(prev.manual ?? {}) };
      manual[year] = (manual[year] ?? []).filter((i) => i.id !== entry.id);
      const moved: ArchiveItem = {
        id: entry.id,
        text: entry.text,
        achieved: false,
        date: new Date().toISOString().slice(0, 10),
      };
      manual[String(nextYear)] = [...(manual[String(nextYear)] ?? []), moved];
      return { ...prev, manual };
    });
    toast.success(`Moved to ${nextYear} →`);
  };

  const addManual = (year: string) => {
    const text = (drafts[year] ?? '').trim();
    if (!text) return;
    const item: ArchiveItem = {
      id: `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      achieved: !!achievedFlags[year],
      date: new Date().toISOString().slice(0, 10),
    };
    setArchive((prev) => ({
      ...prev,
      manual: { ...(prev.manual ?? {}), [year]: [...(prev.manual?.[year] ?? []), item] },
    }));
    setDrafts((prev) => ({ ...prev, [year]: '' }));
  };

  const removeManual = (year: string, id: string) =>
    setArchive((prev) => ({
      ...prev,
      manual: {
        ...(prev.manual ?? {}),
        [year]: (prev.manual?.[year] ?? []).filter((i) => i.id !== id),
      },
    }));

  const setImprove = (year: string, text: string) =>
    setArchive((prev) => ({ ...prev, improve: { ...(prev.improve ?? {}), [year]: text } }));

  const columnsFor = (year: string) => {
    const achieved: ArchiveEntry[] = [];
    const missed: ArchiveEntry[] = [];
    byYear[year]?.forEach((m) => {
      const entry: ArchiveEntry = {
        id: m.id,
        text: m.title,
        date: m.status === 'DONE' ? m.updatedAt.slice(0, 10) : null,
        manual: false,
        milestone: m,
      };
      (m.status === 'DONE' ? achieved : missed).push(entry);
    });
    (archive.manual?.[year] ?? []).forEach((item) => {
      (item.achieved ? achieved : missed).push({
        id: item.id,
        text: item.text,
        date: item.date,
        manual: true,
      });
    });
    return { achieved, missed };
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title"><span className="emoji"><Icon name="mountain" size={15} strokeWidth={2.2} /></span> Yearly milestones review
            <InfoTooltip content="Your Year goals roll up automatically by year. Add manual items, mark what you achieved, and carry anything unfinished to the next year." />
          </h2>
        </div>
        <Link to="/year/current" className="btn btn-small">Open this year →</Link>
      </div>

      {isLoading ? (
        <div className="empty-note">Loading your milestones…</div>
      ) : (
        <div className="archive-years">
          {years.map((year) => {
            const open = openYears[year] ?? year === currentYear;
            const { achieved, missed } = columnsFor(year);
            return (
              <section className="archive-year" key={year}>
                <div className="archive-year-head">
                  <button
                    type="button"
                    className="archive-year-toggle"
                    aria-expanded={open}
                    onClick={() => setOpenYears((prev) => ({ ...prev, [year]: !open }))}
                  >
                    <span className="archive-year-chevron">{open ? '▾' : '▸'}</span>
                    <strong>{year}</strong>
                    <span className="archive-year-counts muted">
                      {achieved.length} achieved · {missed.length} not achieved
                    </span>
                  </button>
                  <Link to={`/year/${year}`} className="btn btn-small">Open year →</Link>
                </div>

                {open && (
                  <div className="archive-year-body">
                    <div className="archive-cols">
                      <div className="archive-col">
                        <div className="archive-col-head achieved">✓ Achieved <span>{achieved.length}</span></div>
                        {achieved.length === 0 ? (
                          <div className="empty-note">None yet.</div>
                        ) : (
                          <div className="archive-items">
                            {achieved.map((e) => (
                              <div className="archive-item" key={e.id}>
                                <span className="archive-pill achieved">✓ Achieved</span>
                                <span className="archive-item-text">{e.text}</span>
                                {e.date && <span className="archive-item-date muted">{fmtDate(e.date)}</span>}
                                {e.manual && (
                                  <button type="button" className="archive-item-del" aria-label={`Remove ${e.text}`} onClick={() => removeManual(year, e.id)}>✕</button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="archive-col">
                        <div className="archive-col-head missed">◐ Not achieved / carried over <span>{missed.length}</span></div>
                        {missed.length === 0 ? (
                          <div className="empty-note">Nothing carried over.</div>
                        ) : (
                          <div className="archive-items">
                            {missed.map((e) => (
                              <div className="archive-item" key={e.id}>
                                <span className="archive-pill missed">◐ Not achieved</span>
                                <span className="archive-item-text">{e.text}</span>
                                <button
                                  type="button"
                                  className="archive-carry"
                                  disabled={carryMilestone.isPending}
                                  onClick={() => moveToNextYear(year, e)}
                                >
                                  Move to Next Year →
                                </button>
                                {e.manual && (
                                  <button type="button" className="archive-item-del" aria-label={`Remove ${e.text}`} onClick={() => removeManual(year, e.id)}>✕</button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="archive-add">
                      <input
                        type="text"
                        value={drafts[year] ?? ''}
                        aria-label={`Add a manual milestone for ${year}`}
                        placeholder="Add a manual milestone…"
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [year]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') addManual(year);
                        }}
                      />
                      <select
                        aria-label={`Status for new ${year} milestone`}
                        value={achievedFlags[year] ? 'achieved' : 'missed'}
                        onChange={(e) => setAchievedFlags((prev) => ({ ...prev, [year]: e.target.value === 'achieved' }))}
                      >
                        <option value="missed">Not achieved</option>
                        <option value="achieved">Achieved</option>
                      </select>
                      <button type="button" className="btn btn-primary btn-small" disabled={!(drafts[year] ?? '').trim()} onClick={() => addManual(year)}>＋ Add</button>
                    </div>

                    <div className="field archive-improve">
                      <label className="field-label-row">💭 What to improve next year <InfoTooltip content="A short reflection for this year — saved with your milestones archive." /></label>
                      <RichTextarea
                        className="small"
                        value={archive.improve?.[year] ?? ''}
                        onChange={(v) => setImprove(year, v)}
                        placeholder="One or two things to do differently…"
                        ariaLabel={`What to improve next year (${year})`}
                      />
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
