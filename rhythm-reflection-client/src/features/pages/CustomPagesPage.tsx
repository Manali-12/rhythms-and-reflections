import { InfoTooltip } from '../../components/InfoTooltip';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { TopBar } from '../../components/TopBar';
import { Icon } from '../../components/Icon';
import { RichTextField } from '../../components/RichTextField';
import { EmojiPicker, QUICK_EMOJI } from '../../components/EmojiPicker';
import { ActionMenu, Button, Input, Select } from '../../components/ui';
import {
  DEFAULT_COIN_JARS,
  PAGE_TEMPLATES,
  useSaveSetting,
  useSaveSettingList,
  useSettings,
  type CoinJar,
  type CustomBlockType,
  type CustomPage,
  type CustomPageBlock,
  type CustomPageSection,
  type CustomPageTemplate,
} from '../../api/settings';
import { createCustomPage, normalizeCustomPage, sectionsForTemplate } from './customPageTemplates';
import { CoinJarCard, emptyCoinJar } from '../finance/CoinJar';

function newId(prefix: string) {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const BLOCK_TYPES: { id: CustomBlockType; label: string; emoji: string }[] = [
  { id: 'notes', label: 'Note', emoji: '📝' },
  { id: 'checklist', label: 'Checklist', emoji: '☑️' },
  { id: 'table', label: 'Key–value', emoji: '▦' },
  { id: 'amount', label: 'Amount / budget', emoji: '💵' },
  { id: 'coinJar', label: 'Coin jar', emoji: '🪙' },
  { id: 'reminders', label: 'Reminder / dose', emoji: '⏰' },
  { id: 'links', label: 'Link', emoji: '🔗' },
  { id: 'tile', label: 'Block tiles', emoji: '🧱' },
];

const TILE_COLORS = ['#5b8def', '#3eb89f', '#d9a441', '#e8735a', '#8b6fd6', '#d478b8', '#6b8f71'];

function emptyBlock(type: CustomBlockType): CustomPageBlock {
  const id = newId('b');
  switch (type) {
    case 'checklist':
      return { id, type, title: 'Checklist', items: [{ id: newId('i'), text: '', done: false }] };
    case 'table':
      return { id, type, title: 'Details', rows: [{ id: newId('r'), key: '', value: '' }] };
    case 'reminders':
      return { id, type, title: 'Reminders', reminders: [{ id: newId('m'), text: '', when: '', done: false }] };
    case 'links':
      return { id, type, title: 'Links', links: [{ id: newId('l'), label: '', url: '' }] };
    case 'amount':
      return { id, type, title: 'Amounts', amounts: [{ id: newId('a'), label: '', amount: 0, kind: 'budget' }] };
    case 'tile':
      return {
        id,
        type,
        title: 'Tiles',
        tiles: [{ id: newId('t'), label: 'New tile', color: TILE_COLORS[0], emoji: '✨' }],
      };
    case 'coinJar':
      return { id, type, title: 'Coin jar', coinJarId: undefined };
    case 'notes':
    default:
      return { id, type: 'notes', title: 'Notes', notes: '' };
  }
}

/* -------------------------------------------------------------- block editor */

function BlockEditor({
  block,
  onChange,
  onRemove,
  onMove,
  canUp,
  canDown,
  moveTargets,
  onMoveToSection,
}: {
  block: CustomPageBlock;
  onChange: (next: CustomPageBlock) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  canUp: boolean;
  canDown: boolean;
  moveTargets?: { id: string; title: string }[];
  onMoveToSection?: (sectionId: string) => void;
}) {
  const meta = BLOCK_TYPES.find((b) => b.id === block.type);

  return (
    <section className="panel custom-block">
      <div className="panel-header compact">
        <h2 className="panel-title">
          <span className="emoji">{meta?.emoji ?? '📄'}</span>
          <input
            className="custom-block-title"
            value={block.title ?? ''}
            aria-label="Block title"
            placeholder={meta?.label ?? 'Block'}
            onChange={(e) => onChange({ ...block, title: e.target.value })}
          />
        </h2>
        <div className="custom-block-actions">
          <ActionMenu
            label="Block actions"
            items={[
              { id: 'up', label: 'Move up', onSelect: () => onMove(-1), disabled: !canUp },
              { id: 'down', label: 'Move down', onSelect: () => onMove(1), disabled: !canDown },
              ...(moveTargets ?? []).map((s) => ({
                id: `to-${s.id}`,
                label: `Move to ${s.title || 'section'}`,
                onSelect: () => onMoveToSection?.(s.id),
              })),
              { id: 'remove', label: 'Remove block', onSelect: onRemove, danger: true },
            ]}
          />
        </div>
      </div>

      {block.type === 'notes' && (
        <RichTextField
          value={block.notes ?? ''}
          onChange={(notes) => onChange({ ...block, notes })}
          placeholder="Write freely…"
          ariaLabel={block.title || 'Notes'}
        />
      )}

      {block.type === 'checklist' && (
        <div className="custom-check-list">
          {(block.items ?? []).map((item) => (
            <div key={item.id} className={`custom-check-row ${item.done ? 'done' : ''}`}>
              <button
                type="button"
                className={`todo-check ${item.done ? 'done' : ''}`}
                aria-pressed={item.done}
                onClick={() =>
                  onChange({
                    ...block,
                    items: (block.items ?? []).map((it) => (it.id === item.id ? { ...it, done: !it.done } : it)),
                  })
                }
              >
                {item.done ? '✓' : ''}
              </button>
              <Input
                className="todo-title"
                value={item.text}
                placeholder="Item…"
                onChange={(e) =>
                  onChange({
                    ...block,
                    items: (block.items ?? []).map((it) => (it.id === item.id ? { ...it, text: e.target.value } : it)),
                  })
                }
              />
              <button
                type="button"
                className="todo-delete"
                aria-label="Remove item"
                onClick={() => onChange({ ...block, items: (block.items ?? []).filter((it) => it.id !== item.id) })}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            className="ui-add-btn"
            onClick={() => onChange({ ...block, items: [...(block.items ?? []), { id: newId('i'), text: '', done: false }] })}
          >
            + Item
          </button>
        </div>
      )}

      {block.type === 'table' && (
        <div className="custom-table">
          {(block.rows ?? []).map((row) => (
            <div key={row.id} className="custom-table-row">
              <Input
                value={row.key}
                placeholder="Label"
                onChange={(e) =>
                  onChange({
                    ...block,
                    rows: (block.rows ?? []).map((r) => (r.id === row.id ? { ...r, key: e.target.value } : r)),
                  })
                }
              />
              <Input
                value={row.value}
                placeholder="Value"
                onChange={(e) =>
                  onChange({
                    ...block,
                    rows: (block.rows ?? []).map((r) => (r.id === row.id ? { ...r, value: e.target.value } : r)),
                  })
                }
              />
              <button
                type="button"
                className="todo-delete"
                aria-label="Remove row"
                onClick={() => onChange({ ...block, rows: (block.rows ?? []).filter((r) => r.id !== row.id) })}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            className="ui-add-btn"
            onClick={() => onChange({ ...block, rows: [...(block.rows ?? []), { id: newId('r'), key: '', value: '' }] })}
          >
            + Row
          </button>
        </div>
      )}

      {block.type === 'amount' && (
        <div className="custom-table">
          {(block.amounts ?? []).map((row) => (
            <div key={row.id} className="custom-table-row amount-row">
              <Input
                value={row.label}
                placeholder="Label"
                onChange={(e) =>
                  onChange({
                    ...block,
                    amounts: (block.amounts ?? []).map((a) => (a.id === row.id ? { ...a, label: e.target.value } : a)),
                  })
                }
              />
              <Input
                type="number"
                tabular
                value={row.amount || ''}
                placeholder="0"
                onChange={(e) =>
                  onChange({
                    ...block,
                    amounts: (block.amounts ?? []).map((a) =>
                      a.id === row.id ? { ...a, amount: Number(e.target.value) || 0 } : a,
                    ),
                  })
                }
              />
              <Select
                label="Amount kind"
                value={row.kind ?? 'budget'}
                options={[
                  { value: 'budget', label: 'Budget' },
                  { value: 'spent', label: 'Spent' },
                  { value: 'income', label: 'Income' },
                ]}
                onChange={(e) =>
                  onChange({
                    ...block,
                    amounts: (block.amounts ?? []).map((a) =>
                      a.id === row.id ? { ...a, kind: e.target.value as 'budget' | 'spent' | 'income' } : a,
                    ),
                  })
                }
              />
              <button
                type="button"
                className="todo-delete"
                aria-label="Remove amount"
                onClick={() => onChange({ ...block, amounts: (block.amounts ?? []).filter((a) => a.id !== row.id) })}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            className="ui-add-btn"
            onClick={() =>
              onChange({
                ...block,
                amounts: [...(block.amounts ?? []), { id: newId('a'), label: '', amount: 0, kind: 'budget' }],
              })
            }
          >
            + Amount
          </button>
        </div>
      )}

      {block.type === 'reminders' && (
        <div className="custom-check-list">
          {(block.reminders ?? []).map((rem) => (
            <div key={rem.id} className={`custom-check-row ${rem.done ? 'done' : ''}`}>
              <button
                type="button"
                className={`todo-check ${rem.done ? 'done' : ''}`}
                aria-pressed={Boolean(rem.done)}
                onClick={() =>
                  onChange({
                    ...block,
                    reminders: (block.reminders ?? []).map((r) => (r.id === rem.id ? { ...r, done: !r.done } : r)),
                  })
                }
              >
                {rem.done ? '✓' : ''}
              </button>
              <Input
                className="todo-title"
                value={rem.text}
                placeholder="Dose or reminder…"
                onChange={(e) =>
                  onChange({
                    ...block,
                    reminders: (block.reminders ?? []).map((r) => (r.id === rem.id ? { ...r, text: e.target.value } : r)),
                  })
                }
              />
              <Input
                type="time"
                value={rem.when ?? ''}
                aria-label="Time"
                onChange={(e) =>
                  onChange({
                    ...block,
                    reminders: (block.reminders ?? []).map((r) => (r.id === rem.id ? { ...r, when: e.target.value } : r)),
                  })
                }
              />
              <button
                type="button"
                className="todo-delete"
                aria-label="Remove reminder"
                onClick={() => onChange({ ...block, reminders: (block.reminders ?? []).filter((r) => r.id !== rem.id) })}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            className="ui-add-btn"
            onClick={() =>
              onChange({
                ...block,
                reminders: [...(block.reminders ?? []), { id: newId('m'), text: '', when: '', done: false }],
              })
            }
          >
            + Reminder
          </button>
        </div>
      )}

      {block.type === 'links' && (
        <div className="custom-table">
          {(block.links ?? []).map((link) => (
            <div key={link.id} className="custom-table-row">
              <Input
                value={link.label}
                placeholder="Label"
                onChange={(e) =>
                  onChange({
                    ...block,
                    links: (block.links ?? []).map((l) => (l.id === link.id ? { ...l, label: e.target.value } : l)),
                  })
                }
              />
              <Input
                value={link.url}
                placeholder="https://…"
                onChange={(e) =>
                  onChange({
                    ...block,
                    links: (block.links ?? []).map((l) => (l.id === link.id ? { ...l, url: e.target.value } : l)),
                  })
                }
              />
              {link.url && (
                <a className="ui-btn ui-btn-ghost ui-btn-sm" href={link.url} target="_blank" rel="noreferrer">
                  Open
                </a>
              )}
              <button
                type="button"
                className="todo-delete"
                aria-label="Remove link"
                onClick={() => onChange({ ...block, links: (block.links ?? []).filter((l) => l.id !== link.id) })}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            className="ui-add-btn"
            onClick={() => onChange({ ...block, links: [...(block.links ?? []), { id: newId('l'), label: '', url: '' }] })}
          >
            + Link
          </button>
        </div>
      )}

      {block.type === 'tile' && (
        <div className="tile-grid">
          {(block.tiles ?? []).map((tile) => (
            <div key={tile.id} className="block-tile" style={{ ['--tile' as string]: tile.color }}>
              <Input
                className="block-tile-emoji"
                value={tile.emoji ?? ''}
                maxLength={4}
                aria-label="Tile emoji"
                onChange={(e) =>
                  onChange({
                    ...block,
                    tiles: (block.tiles ?? []).map((t) => (t.id === tile.id ? { ...t, emoji: e.target.value } : t)),
                  })
                }
              />
              <Input
                className="block-tile-label"
                value={tile.label}
                placeholder="Label"
                onChange={(e) =>
                  onChange({
                    ...block,
                    tiles: (block.tiles ?? []).map((t) => (t.id === tile.id ? { ...t, label: e.target.value } : t)),
                  })
                }
              />
              <div className="block-tile-swatches">
                {TILE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-swatch ${tile.color === c ? 'active' : ''}`}
                    style={{ background: c }}
                    aria-label={`Colour ${c}`}
                    onClick={() =>
                      onChange({
                        ...block,
                        tiles: (block.tiles ?? []).map((t) => (t.id === tile.id ? { ...t, color: c } : t)),
                      })
                    }
                  />
                ))}
              </div>
              <button
                type="button"
                className="todo-delete"
                aria-label="Remove tile"
                onClick={() => onChange({ ...block, tiles: (block.tiles ?? []).filter((t) => t.id !== tile.id) })}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            className="ui-add-btn"
            onClick={() =>
              onChange({
                ...block,
                tiles: [
                  ...(block.tiles ?? []),
                  { id: newId('t'), label: 'New tile', color: TILE_COLORS[(block.tiles?.length ?? 0) % TILE_COLORS.length], emoji: '✨' },
                ],
              })
            }
          >
            + Tile
          </button>
        </div>
      )}

      {block.type === 'coinJar' && (
        <CoinJarBlockEditor block={block} onChange={onChange} />
      )}
    </section>
  );
}

function CoinJarBlockEditor({
  block,
  onChange,
}: {
  block: CustomPageBlock;
  onChange: (next: CustomPageBlock) => void;
}) {
  const { data: settings } = useSettings();
  const save = useSaveSetting();
  const jarsData = settings?.coinJars ?? DEFAULT_COIN_JARS;
  const jars = jarsData.jars;
  const jar = jars.find((j) => j.id === block.coinJarId) ?? jars[0];
  const currency = settings?.finance?.currency;

  const persistJars = (nextJars: CoinJar[], msg?: string) => {
    save.mutate(
      { key: 'coinJars', value: { jars: nextJars, version: (jarsData.version ?? 1) + 1 } },
      {
        onSuccess: () => msg && toast.success(msg),
        onError: () => toast.error('Could not save jar'),
      },
    );
  };

  const ensureJar = () => {
    if (jar) {
      if (!block.coinJarId) onChange({ ...block, coinJarId: jar.id });
      return;
    }
    const created = emptyCoinJar({ title: block.title || 'Coin jar', currency });
    persistJars([...jars, created], 'Jar created');
    onChange({ ...block, coinJarId: created.id });
  };

  if (!jar) {
    return (
      <div className="empty-note">
        No coin jars yet.{' '}
        <button type="button" className="ui-add-btn" onClick={ensureJar}>
          Create jar
        </button>
      </div>
    );
  }

  const displayJar = currency ? { ...jar, currency } : jar;

  return (
    <div className="custom-coin-jar">
      {jars.length > 1 && (
        <Select
          label="Linked jar"
          value={block.coinJarId ?? jar.id}
          options={jars.map((j) => ({ value: j.id, label: j.title }))}
          onChange={(e) => onChange({ ...block, coinJarId: e.target.value })}
        />
      )}
      {!block.coinJarId && (
        <button type="button" className="ui-add-btn" style={{ marginBottom: 8 }} onClick={ensureJar}>
          Link this jar
        </button>
      )}
      <CoinJarCard
        jar={displayJar}
        hideCurrency={Boolean(currency)}
        onChange={(next) =>
          persistJars(jars.map((j) => (j.id === jar.id ? { ...next, currency: currency || next.currency } : j)))
        }
      />
      <button
        type="button"
        className="ui-add-btn"
        style={{ marginTop: 8 }}
        onClick={() => {
          const created = emptyCoinJar({ title: 'New jar', currency });
          persistJars([...jars, created], 'Jar added');
          onChange({ ...block, coinJarId: created.id });
        }}
      >
        + New jar
      </button>
    </div>
  );
}

/* -------------------------------------------------------------- create modal */

export function NewPageModal({ onClose, onCreate }: { onClose: () => void; onCreate: (t: CustomPageTemplate) => void }) {
  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="modal"
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginTop: 0 }}>＋ Create page</h2>
        <p className="muted" style={{ marginTop: -4, fontSize: 13 }}>
          Pick a preset — Finances, Shopping, Medication, Business Ideas, or a blank canvas. You can add sections and blocks afterwards.
        </p>
        <div className="page-template-grid">
          {PAGE_TEMPLATES.map((t) => (
            <button key={t.id} type="button" className="page-template-card" onClick={() => onCreate(t.id)}>
              <span className="page-template-emoji">{t.icon}</span>
              <span className="page-template-name">{t.name}</span>
              <span className="muted" style={{ fontSize: 12 }}>
                {t.blurb}
              </span>
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------- page */

export function CustomPagesPage() {
  const { pageId } = useParams();
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const { data: settings } = useSettings();
  const { replace } = useSaveSettingList<CustomPage>();
  const pages = useMemo(() => (settings?.customPages ?? []).map(normalizeCustomPage), [settings?.customPages]);
  const [showNew, setShowNew] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);

  useEffect(() => {
    if (search.get('new') === '1') {
      setShowNew(true);
      const next = new URLSearchParams(search);
      next.delete('new');
      setSearch(next, { replace: true });
    }
  }, [search, setSearch]);

  // Sidebar "+ New page" can fire while this route is already mounted.
  useEffect(() => {
    const open = () => setShowNew(true);
    window.addEventListener('rr-open-new-page', open);
    return () => window.removeEventListener('rr-open-new-page', open);
  }, []);

  const active = useMemo(() => pages.filter((p) => !p.archived), [pages]);
  const sorted = useMemo(
    () =>
      [...(showArchived ? pages : active)].sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        if (Boolean(a.archived) !== Boolean(b.archived)) return a.archived ? 1 : -1;
        return a.sortOrder - b.sortOrder || a.title.localeCompare(b.title);
      }),
    [pages, active, showArchived],
  );

  const persist = (next: CustomPage[], msg?: string) => {
    replace('customPages', next, {
      onSuccess: () => msg && toast.success(msg),
      onError: () => toast.error('Could not save pages'),
    });
  };

  const create = (template: CustomPageTemplate) => {
    const page = createCustomPage(template, { sortOrder: pages.length });
    persist([...pages, page], `${page.icon} ${page.title} created`);
    setShowNew(false);
    navigate(`/pages/${page.id}`);
  };

  const current = pageId ? pages.find((p) => p.id === pageId) : null;

  if (pageId && !current && settings) {
    return <Navigate to="/pages" replace />;
  }

  if (current) {
    return (
      <CustomPageEditor
        page={current}
        emojiOpen={emojiOpen}
        setEmojiOpen={setEmojiOpen}
        onBack={() => navigate('/pages')}
        onChange={(nextPage) => {
          persist(
            pages.map((p) =>
              p.id === nextPage.id ? { ...nextPage, updatedAt: new Date().toISOString(), version: (p.version ?? 1) + 1 } : p,
            ),
          );
        }}
        onDelete={() => {
          persist(
            pages.filter((p) => p.id !== current.id),
            'Page deleted',
          );
          navigate('/pages');
        }}
        onArchive={() => {
          persist(
            pages.map((p) =>
              p.id === current.id
                ? { ...p, archived: !p.archived, updatedAt: new Date().toISOString(), version: (p.version ?? 1) + 1 }
                : p,
            ),
            current.archived ? 'Page restored' : 'Page archived',
          );
          if (!current.archived) navigate('/pages');
        }}
      />
    );
  }

  return (
    <>
      <TopBar title="Custom Pages" />
      <div className="content">
        <div className="page-header">
          <div>
            <div className="page-kicker">
              <Icon name="layers" size={13} strokeWidth={2.2} /> Custom pages
            </div>
            <h1 className="page-title page-title-row">
              Your pages
              <InfoTooltip content="Create pages with sections and blocks — checklists, notes, budgets, reminders, links, and colour tiles." />
            </h1>
          </div>
          <div className="page-nav">
            <button type="button" className="btn" aria-pressed={showArchived} onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? 'Hide archived' : 'Show archived'}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setShowNew(true)}>
              + New page
            </button>
          </div>
        </div>

        {sorted.length === 0 ? (
          <section className="panel">
            <div className="empty-note">
              📄 No custom pages yet — press <strong>+ New page</strong> to start with a preset.
            </div>
            <div className="page-template-grid" style={{ marginTop: 14 }}>
              {PAGE_TEMPLATES.map((t) => (
                <button key={t.id} type="button" className="page-template-card" onClick={() => create(t.id)}>
                  <span className="page-template-emoji">{t.icon}</span>
                  <span className="page-template-name">{t.name}</span>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {t.blurb}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <div className="custom-page-list">
            {sorted.map((page, index) => (
              <div key={page.id} className={`custom-page-card ${page.archived ? 'archived' : ''} ${page.pinned ? 'pinned' : ''}`}>
                <Link to={`/pages/${page.id}`} className="custom-page-main">
                  <span className="custom-page-icon">{page.icon}</span>
                  <span>
                    <span className="custom-page-title">
                      {page.pinned && <span aria-hidden="true">📌 </span>}
                      {page.title}
                    </span>
                    <span className="muted" style={{ display: 'block', fontSize: 12, marginTop: 2 }}>
                      {PAGE_TEMPLATES.find((t) => t.id === page.preset)?.name ?? 'Custom'}
                      {` · ${page.sections?.length ?? 0} sections`}
                      {page.archived ? ' · Archived' : ''}
                      {` · v${page.version ?? 1}`}
                    </span>
                  </span>
                </Link>
                <div className="custom-page-card-actions">
                  <button
                    type="button"
                    className="btn btn-small"
                    title={page.pinned ? 'Unpin' : 'Pin'}
                    onClick={() =>
                      persist(
                        pages.map((p) =>
                          p.id === page.id
                            ? { ...p, pinned: !p.pinned, updatedAt: new Date().toISOString(), version: (p.version ?? 1) + 1 }
                            : p,
                        ),
                      )
                    }
                  >
                    {page.pinned ? '📌' : 'Pin'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-small"
                    disabled={index === 0}
                    aria-label="Move up"
                    onClick={() => {
                      const ordered = [...sorted];
                      const i = ordered.findIndex((p) => p.id === page.id);
                      if (i <= 0) return;
                      [ordered[i - 1], ordered[i]] = [ordered[i], ordered[i - 1]];
                      const orderMap = new Map(ordered.map((p, idx) => [p.id, idx]));
                      persist(pages.map((p) => ({ ...p, sortOrder: orderMap.get(p.id) ?? p.sortOrder })));
                    }}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    className="btn btn-small"
                    disabled={index >= sorted.length - 1}
                    aria-label="Move down"
                    onClick={() => {
                      const ordered = [...sorted];
                      const i = ordered.findIndex((p) => p.id === page.id);
                      if (i < 0 || i >= ordered.length - 1) return;
                      [ordered[i], ordered[i + 1]] = [ordered[i + 1], ordered[i]];
                      const orderMap = new Map(ordered.map((p, idx) => [p.id, idx]));
                      persist(pages.map((p) => ({ ...p, sortOrder: orderMap.get(p.id) ?? p.sortOrder })));
                    }}
                  >
                    ▼
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>{showNew && <NewPageModal onClose={() => setShowNew(false)} onCreate={create} />}</AnimatePresence>
    </>
  );
}

function CustomPageEditor({
  page,
  onBack,
  onChange,
  onDelete,
  onArchive,
  emojiOpen,
  setEmojiOpen,
}: {
  page: CustomPage;
  onBack: () => void;
  onChange: (page: CustomPage) => void;
  onDelete: () => void;
  onArchive: () => void;
  emojiOpen: boolean;
  setEmojiOpen: (v: boolean) => void;
}) {
  const [title, setTitle] = useState(page.title);
  const [tag, setTag] = useState(page.horizonTag ?? '');
  const defaultIcon = page.defaultIcon || PAGE_TEMPLATES.find((t) => t.id === page.preset)?.icon || '📄';
  const sections = page.sections?.length ? page.sections : [{ id: newId('sec'), title: 'Main', blocks: page.blocks ?? [] }];

  useEffect(() => {
    setTitle(page.title);
    setTag(page.horizonTag ?? '');
  }, [page.id, page.title, page.horizonTag]);

  const commitMeta = (patch: Partial<CustomPage>) => onChange({ ...page, sections, ...patch });

  const updateSections = (next: CustomPageSection[]) => onChange({ ...page, sections: next });

  const updateSection = (secId: string, patch: Partial<CustomPageSection>) => {
    updateSections(sections.map((s) => (s.id === secId ? { ...s, ...patch } : s)));
  };

  const updateBlock = (secId: string, blockId: string, next: CustomPageBlock) => {
    updateSections(
      sections.map((s) =>
        s.id === secId ? { ...s, blocks: s.blocks.map((b) => (b.id === blockId ? next : b)) } : s,
      ),
    );
  };

  const moveBlock = (secId: string, blockId: string, dir: -1 | 1) => {
    updateSections(
      sections.map((s) => {
        if (s.id !== secId) return s;
        const i = s.blocks.findIndex((b) => b.id === blockId);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= s.blocks.length) return s;
        const blocks = [...s.blocks];
        [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
        return { ...s, blocks };
      }),
    );
  };

  const moveBlockToSection = (fromSec: string, blockId: string, toSec: string) => {
    if (fromSec === toSec) return;
    let moving: CustomPageBlock | undefined;
    const stripped = sections.map((s) => {
      if (s.id !== fromSec) return s;
      moving = s.blocks.find((b) => b.id === blockId);
      return { ...s, blocks: s.blocks.filter((b) => b.id !== blockId) };
    });
    if (!moving) return;
    updateSections(stripped.map((s) => (s.id === toSec ? { ...s, blocks: [...s.blocks, moving!] } : s)));
  };

  return (
    <>
      <TopBar title={`${page.icon} ${page.title}`} />
      <div className="content">
        <div className="page-header">
          <div>
            <div className="page-kicker">
              <Icon name="layers" size={13} strokeWidth={2.2} /> Custom page
            </div>
            <h1 className="page-title page-title-row">
              <button
                type="button"
                className="custom-page-icon-btn"
                aria-label="Change icon"
                aria-expanded={emojiOpen}
                onClick={() => setEmojiOpen(!emojiOpen)}
              >
                {page.icon}
              </button>
              <input
                className="custom-page-title-input"
                value={title}
                aria-label="Page title"
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => {
                  if (title.trim() && title !== page.title) commitMeta({ title: title.trim() });
                  else setTitle(page.title);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                }}
              />
              <InfoTooltip content="Add sections, then drop in notes, checklists, amounts, reminders, links, or colour tiles." />
            </h1>
            {emojiOpen && (
              <div style={{ marginTop: 8 }}>
                <div className="emoji-picker" role="listbox" aria-label="Page icon">
                  {QUICK_EMOJI.slice(0, 48).map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      className={`emoji-choice ${page.icon === emoji ? 'active' : ''}`}
                      onClick={() => {
                        commitMeta({ icon: emoji });
                        setEmojiOpen(false);
                      }}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <EmojiPicker
                    value={page.icon}
                    label="Custom page icon"
                    defaultValue={defaultIcon}
                    onChange={(emoji) => {
                      commitMeta({ icon: emoji });
                      setEmojiOpen(false);
                    }}
                  />
                  {page.icon !== defaultIcon && (
                    <button type="button" className="btn btn-small" onClick={() => commitMeta({ icon: defaultIcon })}>
                      ↺ Reset icon
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="page-nav">
            <button type="button" className="btn" onClick={onBack}>
              ← All pages
            </button>
            <button type="button" className="btn" onClick={() => commitMeta({ pinned: !page.pinned })}>
              {page.pinned ? '📌 Pinned' : 'Pin'}
            </button>
            <button type="button" className="btn" onClick={onArchive}>
              {page.archived ? 'Restore' : 'Archive'}
            </button>
            <button type="button" className="btn" style={{ color: 'var(--danger)' }} onClick={onDelete}>
              Delete
            </button>
          </div>
        </div>

        <div className="field" style={{ maxWidth: 280, marginBottom: 16 }}>
          <label className="field-label-row">
            Horizon / date tag <InfoTooltip content="Optional — e.g. 2026-12, Q1, or This year." />
          </label>
          <input
            type="text"
            value={tag}
            placeholder="e.g. 2026-12"
            onChange={(e) => setTag(e.target.value)}
            onBlur={() => commitMeta({ horizonTag: tag.trim() || undefined })}
          />
        </div>

        <div className="stack">
          {sections.map((sec, sIdx) => (
            <section key={sec.id} className="custom-section">
              <div className="custom-section-head">
                <input
                  className="custom-section-title"
                  value={sec.title}
                  aria-label="Section title"
                  onChange={(e) => updateSection(sec.id, { title: e.target.value })}
                />
                <div className="custom-block-actions">
                  <ActionMenu
                    label="Section actions"
                    items={[
                      {
                        id: 'up',
                        label: 'Move up',
                        disabled: sIdx === 0,
                        onSelect: () => {
                          const next = [...sections];
                          [next[sIdx - 1], next[sIdx]] = [next[sIdx], next[sIdx - 1]];
                          updateSections(next);
                        },
                      },
                      {
                        id: 'down',
                        label: 'Move down',
                        disabled: sIdx >= sections.length - 1,
                        onSelect: () => {
                          const next = [...sections];
                          [next[sIdx], next[sIdx + 1]] = [next[sIdx + 1], next[sIdx]];
                          updateSections(next);
                        },
                      },
                      {
                        id: 'remove',
                        label: 'Remove section',
                        disabled: sections.length <= 1,
                        danger: true,
                        onSelect: () => updateSections(sections.filter((s) => s.id !== sec.id)),
                      },
                    ]}
                  />
                </div>
              </div>

              <div className="stack" style={{ gap: 10 }}>
                {sec.blocks.map((block, bIdx) => (
                  <BlockEditor
                    key={block.id}
                    block={block}
                    canUp={bIdx > 0}
                    canDown={bIdx < sec.blocks.length - 1}
                    onChange={(next) => updateBlock(sec.id, block.id, next)}
                    onRemove={() => updateSection(sec.id, { blocks: sec.blocks.filter((b) => b.id !== block.id) })}
                    onMove={(dir) => moveBlock(sec.id, block.id, dir)}
                    moveTargets={sections.filter((s) => s.id !== sec.id).map((s) => ({ id: s.id, title: s.title }))}
                    onMoveToSection={(toId) => moveBlockToSection(sec.id, block.id, toId)}
                  />
                ))}
              </div>

              <div className="custom-add-block">
                <span className="muted" style={{ fontSize: 13 }}>
                  Add a block
                </span>
                {BLOCK_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="ui-add-btn"
                    onClick={() => updateSection(sec.id, { blocks: [...sec.blocks, emptyBlock(t.id)] })}
                  >
                    {t.emoji} {t.label}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="custom-add-block" style={{ marginTop: 8 }}>
          <Button
            onClick={() => updateSections([...sections, { id: newId('sec'), title: `Section ${sections.length + 1}`, blocks: [] }])}
          >
            + New section
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title="Reset blocks to this preset’s starter set"
            onClick={() => onChange({ ...page, sections: sectionsForTemplate(page.preset) })}
          >
            ↺ Preset defaults
          </Button>
        </div>
      </div>
    </>
  );
}

/** Compact nav entries for the sidebar rail. */
export function useCustomPageNav() {
  const { data } = useSettings();
  return useMemo(() => {
    const pages = (data?.customPages ?? []).map(normalizeCustomPage).filter((p) => !p.archived);
    return [...pages].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return a.sortOrder - b.sortOrder || a.title.localeCompare(b.title);
    });
  }, [data?.customPages]);
}
