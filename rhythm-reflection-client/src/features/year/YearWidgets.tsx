import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '../../api/client';
import {
  DEFAULT_COIN_JARS,
  DEFAULT_SLEEP,
  DEFAULT_YEAR_WIDGETS,
  useSaveSetting,
  useSettings,
  type CoinJar,
  type YearWidget,
  type YearWidgetKind,
  type YearWidgetsConfig,
} from '../../api/settings';
import { currentMonthParam } from '../../api/dates';
import { InfoTooltip } from '../../components/InfoTooltip';
import { Button, Select } from '../../components/ui';
import { detectLocaleCurrency, formatMoney } from '../../lib/currency';
import { jarBalance, jarCoinCount, jarLogged } from '../finance/CoinJar';
import { normalizeSleep, yearSleepStats } from '../sleep/sleepStore';
import type { Book } from '../month/Bookshelf';

function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `yw_${Date.now().toString(36)}`;
}

const KIND_META: { id: YearWidgetKind; label: string; emoji: string; to: (year: string) => string }[] = [
  { id: 'coinJar', label: 'Coin jar', emoji: '🪙', to: () => '/finance' },
  { id: 'sleep', label: 'Sleep', emoji: '💤', to: () => '/day/today?tab=timeline' },
  { id: 'blockWall', label: 'Block Wall', emoji: '🧱', to: () => '/insights?tab=wall' },
  { id: 'finance', label: 'Finance', emoji: '💰', to: () => '/finance' },
  { id: 'reading', label: 'Reading', emoji: '📚', to: () => '/gallery?tab=books' },
];

export function YearWidgetsStrip({ year }: { year: string }) {
  const { data: settings } = useSettings();
  const save = useSaveSetting();
  const cfg: YearWidgetsConfig = settings?.yearWidgets ?? DEFAULT_YEAR_WIDGETS;
  const jars = settings?.coinJars ?? DEFAULT_COIN_JARS;
  const sleep = normalizeSleep(settings?.sleepRecords ?? DEFAULT_SLEEP);
  const wall = settings?.blockWall;
  const finance = settings?.finance;
  const [composer, setComposer] = useState(false);

  const { data: books = [] } = useQuery<Book[]>({
    queryKey: ['books'],
    queryFn: () => api.get('/books'),
  });

  const widgets = useMemo(() => {
    const pinned = cfg.widgets.filter((w) => w.pinned);
    const rest = cfg.widgets.filter((w) => !w.pinned);
    return [...pinned, ...rest];
  }, [cfg.widgets]);

  const persist = (next: YearWidgetsConfig, msg?: string) => {
    save.mutate(
      { key: 'yearWidgets', value: next },
      {
        onSuccess: () => msg && toast.success(msg),
        onError: () => toast.error('Could not save year widgets'),
      },
    );
  };

  const add = (kind: YearWidgetKind) => {
    const jarId = kind === 'coinJar' ? jars.jars[0]?.id : undefined;
    const w: YearWidget = { id: newId(), kind, pinned: false, jarId };
    persist({ widgets: [...cfg.widgets, w], version: (cfg.version ?? 1) + 1 }, 'Widget added');
    setComposer(false);
  };

  const patch = (id: string, upd: Partial<YearWidget>) => {
    persist({
      widgets: cfg.widgets.map((w) => (w.id === id ? { ...w, ...upd } : w)),
      version: (cfg.version ?? 1) + 1,
    });
  };

  const remove = (id: string) =>
    persist(
      { widgets: cfg.widgets.filter((w) => w.id !== id), version: (cfg.version ?? 1) + 1 },
      'Widget removed',
    );

  const month = currentMonthParam();
  const sleepStats = yearSleepStats(sleep, year);
  const yearPlacements = (wall?.placements ?? []).filter((p) => p.date.startsWith(`${year}-`));
  const typeCounts = new Map<string, number>();
  for (const p of yearPlacements) {
    typeCounts.set(p.typeId, (typeCounts.get(p.typeId) ?? 0) + 1);
  }
  const topTypes = [...typeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([typeId, n]) => {
      const t = wall?.types.find((x) => x.id === typeId);
      return { label: t?.label ?? 'Block', emoji: t?.emoji ?? '🧱', n };
    });

  const currency = finance?.currency || detectLocaleCurrency();
  const invested = (finance?.holdings ?? []).reduce((s, h) => s + (h.current || 0), 0);
  const spent = (finance?.expenses ?? []).filter((e) => e.month.startsWith(`${year}-`)).reduce((s, e) => s + (e.amount || 0), 0);
  const planned = (finance?.plans ?? []).reduce((s, p) => s + (p.amount || 0), 0);
  const money = (n: number) => formatMoney(n, currency);

  const booksDone = books.filter((b) => {
    if (b.status !== 'DONE') return false;
    const fin = b.finishedAt?.slice(0, 4);
    return !fin || fin === year;
  }).length;
  const booksReading = books.filter((b) => b.status === 'READING').length;

  return (
    <section className="panel year-widgets-panel">
      <div className="panel-header">
        <h2 className="panel-title">
          <span className="emoji">📊</span> Year overview widgets
          <InfoTooltip content="Pin live summaries from Finance, Sleep, Block Wall, and Reading. Click a card to jump to its source page." />
        </h2>
        <Button size="sm" variant="ghost" onClick={() => setComposer((v) => !v)}>
          {composer ? 'Close' : '+ Add'}
        </Button>
      </div>

      {composer && (
        <div className="year-widget-kinds">
          {KIND_META.map((k) => (
            <button key={k.id} type="button" className="year-widget-kind" onClick={() => add(k.id)}>
              <span>{k.emoji}</span> {k.label}
            </button>
          ))}
        </div>
      )}

      {widgets.length === 0 ? (
        <div className="empty-note">No widgets yet — add a Coin Jar, Sleep, Block Wall, Finance, or Reading summary.</div>
      ) : (
        <div className="year-widgets-strip">
          {widgets.map((w) => {
            const meta = KIND_META.find((k) => k.id === w.kind)!;
            const to = meta.to(year);
            return (
              <div key={w.id} className={`year-widget-card ${w.pinned ? 'pinned' : ''}`}>
                <div className="year-widget-tools">
                  <button
                    type="button"
                    className="ui-icon-btn"
                    aria-label={w.pinned ? 'Unpin' : 'Pin'}
                    onClick={() => patch(w.id, { pinned: !w.pinned })}
                  >
                    {w.pinned ? '📌' : '○'}
                  </button>
                  <button type="button" className="ui-icon-btn danger" aria-label="Remove" onClick={() => remove(w.id)}>
                    ✕
                  </button>
                </div>
                <div className="year-widget-kicker">
                  {meta.emoji} {meta.label}
                </div>
                {w.kind === 'coinJar' && (
                  <CoinJarWidgetBody
                    jarId={w.jarId}
                    jars={jars.jars}
                    currency={currency}
                    onPickJar={(jarId) => patch(w.id, { jarId })}
                    to={to}
                  />
                )}
                {w.kind === 'sleep' && (
                  <Link to={to} className="year-widget-link">
                    <div className="year-widget-body">
                      <strong className="tabular-nums">{sleepStats.avg ? `${sleepStats.avg.toFixed(1)}h` : '—'}</strong>
                      <span className="muted">avg · {sleepStats.nights} nights · {sleepStats.consistency}% ≥6h</span>
                    </div>
                  </Link>
                )}
                {w.kind === 'blockWall' && (
                  <Link to={to} className="year-widget-link">
                    <div className="year-widget-body">
                      <strong className="tabular-nums">{yearPlacements.length}</strong>
                      <span className="muted">blocks in {year}</span>
                      {topTypes.length > 0 && (
                        <span className="year-widget-tags">
                          {topTypes.map((t) => (
                            <span key={t.label}>
                              {t.emoji} {t.n}
                            </span>
                          ))}
                        </span>
                      )}
                    </div>
                  </Link>
                )}
                  {w.kind === 'finance' && (
                  <Link to={to} className="year-widget-link">
                    <div className="year-widget-body">
                      <span>
                        Invested <strong className="tabular-nums">{money(invested)}</strong>
                      </span>
                      <span>
                        Spent <strong className="tabular-nums">{money(spent)}</strong>
                      </span>
                      <span className="muted">
                        Other/plans <span className="tabular-nums">{money(planned)}</span>
                        {month ? ` · ${month}` : ''}
                      </span>
                    </div>
                  </Link>
                )}
                {w.kind === 'reading' && (
                  <Link to={to} className="year-widget-link">
                    <div className="year-widget-body">
                      <strong className="tabular-nums">{booksDone}</strong>
                      <span className="muted">finished · {booksReading} reading</span>
                    </div>
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function CoinJarWidgetBody({
  jarId,
  jars,
  currency,
  onPickJar,
  to,
}: {
  jarId?: string;
  jars: CoinJar[];
  currency: string;
  onPickJar: (id: string) => void;
  to: string;
}) {
  const jar = jars.find((j) => j.id === jarId) ?? jars[0];
  if (!jar) {
    return (
      <Link to={to} className="year-widget-link">
        <div className="muted" style={{ fontSize: 13 }}>No jars yet — create one on Finance.</div>
      </Link>
    );
  }
  const bal = jarBalance(jar);
  const { whole } = jarCoinCount(jar);
  const logged = jarLogged(jar);
  const cur = currency || jar.currency;
  return (
    <div className="year-widget-body">
      {jars.length > 1 && (
        <Select
          label="Jar"
          value={jar.id}
          options={jars.map((j) => ({ value: j.id, label: j.title }))}
          onChange={(e) => onPickJar(e.target.value)}
        />
      )}
      <Link to={to} className="year-widget-link">
        <strong className="tabular-nums">{formatMoney(bal, cur)}</strong>
        <span className="muted">
          / {formatMoney(jar.targetAmount, cur)} · {whole} coins ·{' '}
          {jar.mode === 'save' ? `saved ${formatMoney(logged, cur)}` : `spent ${formatMoney(logged, cur)}`}
        </span>
      </Link>
    </div>
  );
}
