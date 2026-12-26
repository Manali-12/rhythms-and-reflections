import { InfoTooltip } from '../../components/InfoTooltip';
import { useState } from 'react';
import { TopBar } from '../../components/TopBar';
import { SectionTabs } from '../../components/SectionTabs';
import { RichTextarea } from '../../components/RichTextarea';
import { CollagePanel, VisionBoardPanel, useLifetimeReflect, useVisionBoard, useVisionPhotos } from './VisionBoard';
import { YearlyArchive } from './YearlyArchive';
import { Icon } from '../../components/Icon';

const LIFETIME_TABS = [
  { id: 'plan', icon: <Icon name="compass" size={14} strokeWidth={2.2} />, label: 'Plan' },
  { id: 'vision', icon: <Icon name="image" size={14} strokeWidth={2.2} />, label: 'Vision board' },
  { id: 'collage', icon: <Icon name="layers" size={14} strokeWidth={2.2} />, label: 'Collage' },
  { id: 'reflect', icon: <Icon name="pencil" size={14} strokeWidth={2.2} />, label: 'Reflect' },
  { id: 'milestones', icon: <Icon name="mountain" size={14} strokeWidth={2.2} />, label: 'Milestones' },
] as const;
type LifetimeTab = (typeof LIFETIME_TABS)[number]['id'];

export function LifetimePage() {
  const [tab, setTab] = useState<LifetimeTab>('plan');
  // One shared store for the vision fields — Plan and Vision board are two
  // views of the same saved data (the old component-state drafts are gone).
  const { areas, update } = useVisionBoard();
  const photos = useVisionPhotos();
  const { draft, setDraft } = useLifetimeReflect();

  return (
    <>
      <TopBar title="Lifetime" />
      <div className="content">
        <div className="page-header">
          <div>
            <div className="page-kicker page-kicker-plans"><Icon name="mountain" size={13} strokeWidth={2.2} /> Lifetime horizon</div>
            <h1 className="page-title page-title-row">The long view<InfoTooltip content="Life areas, values, long-term vision and major milestones." /></h1>
          </div>
        </div>

        <SectionTabs tabs={LIFETIME_TABS} active={tab} onChange={setTab} ariaLabel="Lifetime sections" />

        <div className="stack">
          {tab === 'plan' && (
            <section className="panel">
              <div className="panel-header">
                <h2 className="panel-title"><span className="emoji"><Icon name="compass" size={15} strokeWidth={2.2} /></span> Plan</h2>
                <span className="muted" style={{ fontSize: 12 }}>Vision &amp; big goals · autosaved</span>
              </div>
              {areas.map((a) => (
                <div className="field" key={a.id}>
                  <label>{a.emoji} {a.name}{a.targetYear ? ` · by ${a.targetYear}` : ''}</label>
                  <RichTextarea
                    className="small"
                    value={a.intention}
                    onChange={(v) => update(a.id, { intention: v })}
                    placeholder={`Long-term intention for ${a.name.toLowerCase()}…`}
                    ariaLabel={a.name}
                  />
                </div>
              ))}
            </section>
          )}

          {tab === 'vision' && <VisionBoardPanel areas={areas} update={update} photos={photos} />}

          {tab === 'collage' && <CollagePanel areas={areas} photos={photos} />}

          {tab === 'reflect' && (
            <section className="panel">
              <div className="panel-header">
                <h2 className="panel-title"><span className="emoji"><Icon name="journal" size={15} strokeWidth={2.2} /></span> Reflect</h2>
                <span className="muted" style={{ fontSize: 12 }}>Values &amp; legacy</span>
              </div>
              <div className="field"><label>🌟 Values I want to live by</label><RichTextarea value={draft('values')} onChange={setDraft('values')} placeholder="What matters most?" ariaLabel="Values I want to live by" /></div>
              <div className="field"><label>🕊️ Legacy / meaning</label><RichTextarea className="small" value={draft('legacy')} onChange={setDraft('legacy')} placeholder="What do you want your life to stand for?" ariaLabel="Legacy and meaning" /></div>
            </section>
          )}

          {tab === 'milestones' && <YearlyArchive />}
        </div>
      </div>
    </>
  );
}
