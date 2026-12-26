import { useRef, useState, type CSSProperties } from 'react';
import { toast } from 'sonner';
import { InfoTooltip } from '../../components/InfoTooltip';
import { Icon } from '../../components/Icon';
import { compressPhoto } from '../../lib/image';
import { renderRich } from '../../lib/rich';
import {
  VisionBoardPanel,
  useVisionWheel,
  type VisionPhotos,
  type VisionWheel,
} from '../lifetime/VisionBoard';
import type { VisionArea, VisionEntry } from '../../api/settings';

type BoardView = 'wheel' | 'collage' | 'cards';
type EntryKind = VisionEntry['kind'];

const LEVELS = [
  { n: 1, name: 'Seed', blurb: 'Just planted — an idea or early intention.' },
  { n: 2, name: 'Growing', blurb: 'Taking shape with regular attention.' },
  { n: 3, name: 'Strong', blurb: 'Established, steady and reliable.' },
  { n: 4, name: 'Anchor', blurb: 'A rooted, unshakable part of life.' },
];

const ENTRY_KINDS: { id: EntryKind; emoji: string; label: string }[] = [
  { id: 'note', emoji: '📝', label: 'Note' },
  { id: 'vision', emoji: '✨', label: 'Vision' },
  { id: 'quote', emoji: '💬', label: 'Quote' },
  { id: 'link', emoji: '🔗', label: 'Link' },
  { id: 'check', emoji: '☑️', label: 'Checklist' },
  { id: 'photo', emoji: '📷', label: 'Photo' },
  { id: 'chip', emoji: '🎨', label: 'Colour chip' },
];

const CHIP_COLORS = ['#4f8a5c', '#3f7fc4', '#d97757', '#c85f86', '#7a63c9', '#b08968', '#2f9e8f', '#e0a83c', '#6f9fd8', '#e5989b'];
const CX = 220;
const CY = 220;
const RINGS = [190, 154, 118, 82, 46]; // outer → inner (Seed → Anchor)

/** Point on the wheel: 0° = 12 o'clock, clockwise. */
function polar(r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) };
}

/** One slice of one concentric ring band. */
function bandPath(start: number, end: number, rOuter: number, rInner: number) {
  const a = polar(rOuter, start);
  const b = polar(rOuter, end);
  const c = polar(rInner, end);
  const d = polar(rInner, start);
  const large = end - start > 180 ? 1 : 0;
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${rOuter} ${rOuter} 0 ${large} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)} L ${c.x.toFixed(2)} ${c.y.toFixed(2)} A ${rInner} ${rInner} 0 ${large} 0 ${d.x.toFixed(2)} ${d.y.toFixed(2)} Z`;
}

/** Deterministic tilt/offset so the collage feels hand-pinned but stays stable. */
function pinGeometry(key: string, shuffle: number) {
  let h = 2166136261 ^ shuffle;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const n = Math.abs(h);
  return { tilt: ((n % 9) - 4) * 1.15, dx: ((n >> 4) % 13) - 6, dy: ((n >> 8) % 15) - 7 };
}

function EntryView({ entry, onToggle }: { entry: VisionEntry; onToggle?: () => void }) {
  if (entry.kind === 'photo' && entry.url) {
    return <img className="vwe-photo" src={entry.url} alt={entry.text || 'Vision photo'} loading="lazy" />;
  }
  if (entry.kind === 'chip') {
    return (
      <span className="vwe-chip" style={{ '--chip-color': entry.color || '#4f8a5c' } as CSSProperties}>
        <span className="vwe-chip-dot" />
        <span>{entry.text || 'Colour'}</span>
      </span>
    );
  }
  if (entry.kind === 'link' && entry.url) {
    return (
      <a className="vwe-link" href={entry.url} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()}>
        🔗 {entry.text || entry.url}
      </a>
    );
  }
  if (entry.kind === 'check') {
    return (
      <span className="vwe-check">
        <button type="button" className={entry.done ? 'on' : ''} aria-label={entry.done ? 'Mark unchecked' : 'Mark checked'} onClick={(e) => { e.stopPropagation(); onToggle?.(); }}>
          {entry.done ? '✓' : ''}
        </button>
        <span className={entry.done ? 'done' : ''}>{renderRich(entry.text)}</span>
      </span>
    );
  }
  if (entry.kind === 'quote') return <span className="vwe-quote">“{renderRich(entry.text)}”</span>;
  if (entry.kind === 'vision') return <span className="vwe-vision">✨ {renderRich(entry.text)}</span>;
  return <span className="vwe-note">{renderRich(entry.text)}</span>;
}

/** Slice drawer — add anything to a life area, set its level, rename / reorder. */
function SliceDrawer({
  area,
  areas,
  wheel,
  photos,
  onRename,
  onMove,
  onRemove,
  onClose,
}: {
  area: VisionArea;
  areas: VisionArea[];
  wheel: VisionWheel;
  photos: VisionPhotos;
  onRename: (id: string, patch: Partial<VisionArea>) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<EntryKind>('vision');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [chipColor, setChipColor] = useState(area.color || CHIP_COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [viewingPhoto, setViewingPhoto] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const entries = wheel.getEntries(area.id);
  const level = wheel.getLevel(area.id);
  const idx = areas.findIndex((a) => a.id === area.id);

  const add = () => {
    const value = text.trim();
    if (!value && kind !== 'photo') return;
    if (kind === 'link' && !/^https?:\/\//i.test(url.trim())) {
      toast.error('Add a link starting with https://');
      return;
    }
    wheel.addEntry(area.id, {
      kind,
      text: value || (kind === 'photo' ? 'Photo' : ''),
      url: kind === 'link' ? url.trim() : kind === 'photo' ? url : undefined,
      done: kind === 'check' ? false : undefined,
      color: kind === 'chip' ? chipColor : undefined,
    });
    setText('');
    setUrl('');
    toast.success('Added to your wheel ✨');
  };

  const onPickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressPhoto(file, 760, 0.7);
      wheel.addEntry(area.id, { kind: 'photo', text: text.trim() || file.name.replace(/\.[^.]+$/, ''), url: dataUrl });
      setText('');
      toast.success('Photo pinned 📷');
    } catch {
      toast.error('Could not read that image');
    }
  };

  return (
    <div className="wheel-drawer-backdrop" onClick={onClose}>
      <aside className="wheel-drawer" role="dialog" aria-label={`${area.name} slice`} onClick={(e) => e.stopPropagation()}>
        <div className="wheel-drawer-head">
          <div className="wheel-drawer-title">
            <button
              type="button"
              className="wheel-drawer-emoji"
              style={{ background: area.color }}
              title="Change emoji"
              aria-label={`Change emoji for ${area.name}`}
              onClick={() => {
                const next = window.prompt('Emoji or short symbol', area.emoji);
                if (next !== null && next.trim()) onRename(area.id, { emoji: next.trim().slice(0, 8) });
              }}
            >{area.emoji}</button>
            <div>
              <input
                className="wheel-drawer-name"
                value={area.name}
                maxLength={60}
                aria-label="Rename slice"
                onChange={(e) => onRename(area.id, { name: e.target.value })}
              />
              <div className="muted" style={{ fontSize: 11.5 }}>Level {level} · {LEVELS[level - 1].name} · {entries.length} item{entries.length === 1 ? '' : 's'}</div>
            </div>
          </div>
          <button type="button" className="icon-btn" aria-label="Close slice drawer" onClick={onClose}><Icon name="close" size={16} /></button>
        </div>

        <div className="wheel-drawer-body">

          <div className="wheel-level-block">
            <div className="section-label" style={{ marginBottom: 8 }}>Level</div>
            <div className="wheel-level-picks">
              {LEVELS.map((l) => (
                <button
                  key={l.n}
                  type="button"
                  className={`wheel-level-pick ${level === l.n ? 'on' : ''}`}
                  style={{ '--lv-color': area.color } as CSSProperties}
                  aria-pressed={level === l.n}
                  title={l.blurb}
                  onClick={() => wheel.setLevel(area.id, l.n)}
                >
                  <strong>{l.n} · {l.name}</strong>
                  <span>{l.blurb}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="section-label">Add anything to this slice</div>
          <div className="wheel-kind-tabs" role="group" aria-label="Entry type">
            {ENTRY_KINDS.map((k) => (
              <button key={k.id} type="button" className={kind === k.id ? 'on' : ''} onClick={() => setKind(k.id)}>
                {k.emoji} {k.label}
              </button>
            ))}
          </div>

          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickPhoto} />
          {kind === 'photo' ? (
            <div className="wheel-photo-add">
              <button type="button" className="btn" onClick={() => fileRef.current?.click()}>📷 Choose a photo</button>
              <input type="text" placeholder="Caption (optional)" value={text} onChange={(e) => setText(e.target.value)} />
            </div>
          ) : (
            <div className="wheel-composer">
              {kind === 'link' && (
                <input type="url" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
              )}
              {kind === 'chip' && (
                <div className="wheel-chip-picks">
                  {CHIP_COLORS.map((c) => (
                    <button key={c} type="button" className={`vb-swatch ${chipColor === c ? 'on' : ''}`} style={{ background: c }} aria-label={`Colour ${c}`} onClick={() => setChipColor(c)} />
                  ))}
                </div>
              )}
              <textarea
                rows={2}
                value={text}
                placeholder={kind === 'check' ? 'Something to do or tick off…' : kind === 'quote' ? 'A line worth keeping…' : kind === 'chip' ? 'Label for this colour chip…' : 'Write anything…'}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) add(); }}
              />
              <button type="button" className="btn btn-primary btn-small" onClick={add} disabled={!text.trim()}>＋ Add {ENTRY_KINDS.find((k) => k.id === kind)?.label.toLowerCase()}</button>
            </div>
          )}

          <div className="wheel-entries-head">
            <div className="section-label" style={{ marginBottom: 0 }}>In this slice · {entries.length}</div>
            <div className="wheel-slice-actions">
              <button type="button" className="btn btn-small" disabled={idx <= 0} title="Move slice earlier" onClick={() => onMove(area.id, -1)}>▲</button>
              <button type="button" className="btn btn-small" disabled={idx >= areas.length - 1} title="Move slice later" onClick={() => onMove(area.id, 1)}>▼</button>
              <button type="button" className="btn btn-small" title="Remove slice" onClick={() => { if (window.confirm(`Remove "${area.name}" from the wheel?`)) { onRemove(area.id); onClose(); } }}>🗑</button>
            </div>
          </div>

          {entries.length === 0 && <div className="empty-note">Nothing pinned here yet.</div>}
          <div className="wheel-entries">
            {entries.map((entry) => (
              <div className="wheel-entry" key={entry.id}>
                {editingId === entry.id ? (
                  <div className="wheel-entry-edit">
                    <textarea rows={2} value={editText} onChange={(e) => setEditText(e.target.value)} />
                    <button type="button" className="btn btn-primary btn-small" onClick={() => {
                      wheel.updateEntry(area.id, entry.id, { text: editText });
                      setEditingId(null);
                    }}>Save</button>
                    <button type="button" className="btn btn-small" onClick={() => setEditingId(null)}>Cancel</button>
                  </div>
                ) : (
                  <>
                    <div className="wheel-entry-main" onClick={() => entry.kind === 'photo' && entry.url && setViewingPhoto(entry.url)}>
                      <EntryView
                        entry={entry}
                        onToggle={() => wheel.updateEntry(area.id, entry.id, { done: !entry.done })}
                      />
                    </div>
                    <div className="wheel-entry-tools">
                      <button type="button" title="Edit text" aria-label="Edit entry" onClick={() => { setEditingId(entry.id); setEditText(entry.text); }}>✎</button>
                      <button type="button" title="Remove" aria-label="Remove entry" onClick={() => wheel.removeEntry(area.id, entry.id)}>✕</button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          {photos.get(area.id).length > 0 && (
            <div className="wheel-legacy-photos">
              <div className="section-label" style={{ marginBottom: 6 }}>Card photos</div>
              <div className="vb-collage">
                {photos.get(area.id).map((url, i) => (
                  <button type="button" key={i} className="vb-shot" onClick={() => setViewingPhoto(url)}><img src={url} alt="" /></button>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>

      {viewingPhoto && (
        <div className="modal-backdrop" onClick={(e) => { e.stopPropagation(); setViewingPhoto(null); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <img src={viewingPhoto} alt="" style={{ width: '100%', borderRadius: 12, display: 'block' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button type="button" className="btn btn-primary" onClick={() => setViewingPhoto(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Year → Board: Wheel (7-part levels), Collage pinboard, and Cards editor. */
export function YearBoardPanel({
  areas,
  update,
  add,
  move,
  remove,
  photos,
}: {
  areas: VisionArea[];
  update: (id: string, patch: Partial<VisionArea>) => void;
  add: (patch?: Partial<VisionArea>) => VisionArea;
  move: (id: string, direction: -1 | 1) => void;
  remove: (id: string) => void;
  photos: VisionPhotos;
}) {
  const wheel = useVisionWheel();
  const [view, setView] = useState<BoardView>('wheel');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shuffle, setShuffle] = useState(0);
  const [viewingPhoto, setViewingPhoto] = useState<string | null>(null);

  const selected = areas.find((a) => a.id === selectedId) ?? null;
  const sliceAngle = 360 / Math.max(1, areas.length);
  const gap = Math.min(1.4, sliceAngle * 0.04);

  const pins = areas.flatMap((a) => {
    const list: { key: string; area: VisionArea; entry?: VisionEntry; url?: string; text: string; kind: string }[] = [];
    for (const entry of wheel.getEntries(a.id)) {
      if (entry.kind === 'check' && entry.done) continue;
      list.push({ key: entry.id, area: a, entry, text: entry.text, kind: entry.kind });
    }
    for (const url of photos.get(a.id)) {
      list.push({ key: `${a.id}-card-${url.length}`, area: a, url, text: a.name, kind: 'photo' });
    }
    if (a.intention.trim()) {
      list.push({ key: `${a.id}-intention`, area: a, text: a.intention.trim(), kind: 'note' });
    }
    return list;
  });

  return (
    <section className="panel year-board">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <span className="emoji"><Icon name="image" size={15} strokeWidth={2.2} /></span> Vision board
            <InfoTooltip content="Wheel: click a slice to open its level and add notes, photos, links or checklists. Click a ring band to set its level. Collage: a hand-pinned moodboard of everything on your board. Cards: detailed text editing." />
          </h2>
        </div>
        <div className="year-board-header-right">
          <span className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{areas.length} areas</span>
          <div className="density-switch" role="group" aria-label="Vision board view">
            <button type="button" className={view === 'wheel' ? 'active' : ''} aria-pressed={view === 'wheel'} onClick={() => setView('wheel')}>◉ Wheel</button>
            <button type="button" className={view === 'collage' ? 'active' : ''} aria-pressed={view === 'collage'} onClick={() => setView('collage')}>📌 Collage</button>
            <button type="button" className={view === 'cards' ? 'active' : ''} aria-pressed={view === 'cards'} onClick={() => setView('cards')}>▦ Cards</button>
          </div>
        </div>
      </div>

      {view === 'cards' && <VisionBoardPanel areas={areas} update={update} photos={photos} embedded />}

      {view === 'wheel' && (
        <div className="wheel-layout">
          <div className="wheel-canvas">
            <svg viewBox="0 0 440 440" role="img" aria-label={`7-part leveled vision wheel with ${areas.length} areas`} className="wheel-svg">
              {areas.map((a, i) => {
                const start = i * sliceAngle + gap / 2;
                const end = (i + 1) * sliceAngle - gap / 2;
                const level = wheel.getLevel(a.id);
                const count = wheel.getEntries(a.id).length + photos.get(a.id).length;
                const mid = (start + end) / 2;
                const emojiPos = polar(172, mid);
                const badgePos = polar(142, mid);
                const labelPos = polar(210, mid);
                return (
                  <g key={a.id}>
                    {RINGS.slice(0, 4).map((rOuter, ringIdx) => {
                      const rInner = RINGS[ringIdx + 1];
                      const ringLevel = ringIdx + 1; // outer = Seed (1) → inner = Anchor (4)
                      const filled = ringLevel <= level;
                      return (
                        <path
                          key={ringLevel}
                          d={bandPath(start, end, rOuter, rInner)}
                          fill={a.color || '#4f8a5c'}
                          fillOpacity={filled ? 0.24 + ringIdx * 0.16 : 0.06}
                          className={`wheel-band ${selectedId === a.id ? 'selected' : ''}`}
                          stroke="var(--bg-panel)"
                          strokeWidth={1.5}
                          role="button"
                          tabIndex={0}
                          aria-label={`${a.name} · ${LEVELS[ringLevel - 1].name} (level ${ringLevel} of 4)`}
                          onClick={() => { wheel.setLevel(a.id, ringLevel); setSelectedId(a.id); }}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); wheel.setLevel(a.id, ringLevel); setSelectedId(a.id); } }}
                        />
                      );
                    })}
                    <g className="wheel-slice-badge" onClick={() => setSelectedId(a.id)} style={{ cursor: 'pointer' }}>
                      <text x={emojiPos.x} y={emojiPos.y} textAnchor="middle" dominantBaseline="central" fontSize={18}>{a.emoji}</text>
                      {count > 0 && (
                        <>
                          <circle cx={badgePos.x} cy={badgePos.y} r={10} fill={a.color || '#4f8a5c'} stroke="var(--bg-panel)" strokeWidth={1.5} />
                          <text x={badgePos.x} y={badgePos.y} textAnchor="middle" dominantBaseline="central" fontSize={9.5} fontWeight={750} fill="#fff">{count}</text>
                        </>
                      )}
                      <text
                        x={labelPos.x} y={labelPos.y} textAnchor="middle" dominantBaseline="central"
                        fontSize={9.5} fontWeight={700} fill="var(--ink-3)"
                      >
                        {a.name.length > 16 ? `${a.name.slice(0, 15)}…` : a.name}
                      </text>
                    </g>
                  </g>
                );
              })}
              <circle cx={CX} cy={CY} r={43} fill="var(--bg-softer)" stroke="var(--card-line)" strokeWidth={1.5} />
              <text x={CX} y={CY - 7} textAnchor="middle" fontSize={9} fontWeight={750} fill="var(--ink-4)" letterSpacing="0.08em">LEVELS</text>
              <text x={CX} y={CY + 10} textAnchor="middle" fontSize={11} fontWeight={750} fill="var(--ink-2)">{areas.length} areas</text>
            </svg>
            <div className="wheel-level-legend">
              {LEVELS.map((l) => (
                <span key={l.n} className="wheel-legend-item"><strong>{l.n}</strong> {l.name}</span>
              ))}
            </div>
          </div>

          <div className="wheel-slice-list">
            <div className="section-label">Slices <InfoTooltip content="Rename a slice inline, use ▲ ▼ to reorder the wheel, or add another area. Each slice keeps its own level, notes, photos, links and checklists." /></div>
            {areas.map((a, i) => {
              const level = wheel.getLevel(a.id);
              const count = wheel.getEntries(a.id).length + photos.get(a.id).length;
              return (
                <div className="wheel-slice-row" key={a.id} style={{ '--vb-accent': a.color } as CSSProperties}>
                  <button type="button" className="wheel-slice-open" onClick={() => setSelectedId(a.id)}>
                    <span className="wheel-slice-emoji">{a.emoji}</span>
                    <span className="wheel-slice-info">
                      <strong>{a.name}</strong>
                      <span className="muted">{level} · {LEVELS[level - 1].name} · {count} item{count === 1 ? '' : 's'}</span>
                    </span>
                    <span className="wheel-slice-dot" />
                  </button>
                  <div className="wheel-row-tools">
                    <button type="button" disabled={i <= 0} aria-label={`Move ${a.name} earlier`} onClick={() => move(a.id, -1)}>▲</button>
                    <button type="button" disabled={i >= areas.length - 1} aria-label={`Move ${a.name} later`} onClick={() => move(a.id, 1)}>▼</button>
                  </div>
                </div>
              );
            })}
            <button type="button" className="btn btn-small wheel-add-slice" onClick={() => { const created = add({ name: 'New area' }); if (created) setSelectedId(created.id); }}>＋ Add slice</button>
          </div>
        </div>
      )}

      {view === 'collage' && (
        <div className="wheel-collage-wrap">
          <div className="wheel-collage-bar">
            <span className="muted" style={{ fontSize: 12 }}>{pins.length} pin{pins.length === 1 ? '' : 's'} · click any pin to edit</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-small" disabled={areas.length === 0} onClick={() => setSelectedId(selectedId ?? areas[0]?.id ?? null)}>＋ Add pin</button>
              <button type="button" className="btn btn-small" onClick={() => setShuffle((s) => s + 1)}>↻ Rearrange</button>
            </div>
          </div>
          <div className="wheel-collage">
            {pins.map((pin, i) => {
              const g = pinGeometry(pin.key, shuffle);
              const isPhoto = pin.kind === 'photo' && (pin.url || pin.entry?.url);
              return (
                <div
                  key={pin.key}
                  className={`pin-card pin-${pin.kind}`}
                  style={{
                    '--pin-color': pin.area.color,
                    '--tilt': `${g.tilt}deg`,
                    '--dx': `${g.dx}px`,
                    '--dy': `${g.dy}px`,
                    zIndex: 5 + (i % 7),
                  } as CSSProperties}
                  onClick={() => setSelectedId(pin.area.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(pin.area.id); } }}
                >
                  <span className="pin-head"><span className="pin-dot" />{pin.area.emoji} {pin.area.name}</span>
                  {isPhoto ? (
                    <img src={pin.url || pin.entry?.url} alt={pin.text} onClick={(e) => { e.stopPropagation(); setViewingPhoto(pin.url || pin.entry?.url || null); }} />
                  ) : pin.entry ? (
                    <EntryView entry={pin.entry} onToggle={() => wheel.updateEntry(pin.area.id, pin.entry!.id, { done: !pin.entry!.done })} />
                  ) : (
                    <span className="vwe-note">{renderRich(pin.text)}</span>
                  )}
                </div>
              );
            })}
            {pins.length === 0 && <div className="empty-note">Add a vision, quote, colour chip or photo to any slice and it will pin itself here.</div>}
          </div>
        </div>
      )}

      {selected && (
        <SliceDrawer
          key={selected.id}
          area={selected}
          areas={areas}
          wheel={wheel}
          photos={photos}
          onRename={update}
          onMove={move}
          onRemove={remove}
          onClose={() => setSelectedId(null)}
        />
      )}

      {viewingPhoto && (
        <div className="modal-backdrop" onClick={() => setViewingPhoto(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <img src={viewingPhoto} alt="" style={{ width: '100%', borderRadius: 12, display: 'block' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button type="button" className="btn btn-primary" onClick={() => setViewingPhoto(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
