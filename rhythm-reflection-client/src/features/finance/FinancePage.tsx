import { InfoTooltip } from '../../components/InfoTooltip';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { TopBar } from '../../components/TopBar';
import { Icon } from '../../components/Icon';
import { SectionTabs } from '../../components/SectionTabs';
import { Button, Input, Select } from '../../components/ui';
import {
  DEFAULT_COIN_JARS,
  useSaveSetting,
  useSettings,
  type CoinJar,
  type CoinJarsData,
  type FinanceData,
  type FinanceExpense,
  type FinanceHolding,
  type FinancePlanItem,
} from '../../api/settings';
import { currentMonthParam } from '../../api/dates';
import { CURRENCY_OPTIONS, detectLocaleCurrency, formatMoney } from '../../lib/currency';
import { CoinJarCard, emptyCoinJar, jarBalance } from './CoinJar';

function newId(prefix: string) {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const HOLDING_KINDS: { id: FinanceHolding['kind']; label: string }[] = [
  { id: 'stocks', label: 'Stocks' },
  { id: 'index', label: 'Index funds' },
  { id: 'cash', label: 'Emergency / cash' },
  { id: 'other', label: 'Other' },
];

const PLAN_KINDS: { id: FinancePlanItem['kind']; label: string }[] = [
  { id: 'bill', label: 'Bill' },
  { id: 'sinking', label: 'Sinking fund' },
  { id: 'tax', label: 'Tax / insurance' },
  { id: 'debt', label: 'Debt' },
  { id: 'goal', label: 'Goal' },
  { id: 'other', label: 'Other' },
];

const EMPTY: FinanceData = { holdings: [], expenses: [], plans: [], version: 1 };

export function FinancePage() {
  const { data: settings } = useSettings();
  const save = useSaveSetting();
  const data: FinanceData = settings?.finance ?? EMPTY;
  const currency = data.currency || detectLocaleCurrency();
  const money = (n: number) => formatMoney(n, currency);
  const jarsData: CoinJarsData = settings?.coinJars ?? DEFAULT_COIN_JARS;
  const [tab, setTab] = useState<'invest' | 'spend' | 'plan' | 'jars'>('invest');
  const [month, setMonth] = useState(currentMonthParam());
  const [customCode, setCustomCode] = useState('');

  const persist = (next: FinanceData, msg?: string) => {
    save.mutate(
      { key: 'finance', value: { ...next, updatedAt: new Date().toISOString(), version: (data.version ?? 1) + 1 } },
      {
        onSuccess: () => msg && toast.success(msg),
        onError: () => toast.error('Could not save finance data'),
      },
    );
  };

  const persistJars = (next: CoinJarsData, msg?: string) => {
    save.mutate(
      { key: 'coinJars', value: next },
      {
        onSuccess: () => msg && toast.success(msg),
        onError: () => toast.error('Could not save coin jars'),
      },
    );
  };

  const invested = data.holdings.reduce((s, h) => s + (h.current || 0), 0);
  const spent = data.expenses.filter((e) => e.month === month).reduce((s, e) => s + (e.amount || 0), 0);
  const incomeish = data.holdings.reduce((s, h) => s + Math.max(0, (h.current || 0) - (h.target || 0)), 0);
  const jarTotal = jarsData.jars.reduce((s, j) => s + jarBalance(j), 0);
  const net = invested - spent;

  const monthExpenses = useMemo(() => data.expenses.filter((e) => e.month === month), [data.expenses, month]);

  return (
    <>
      <TopBar title="Finance" />
      <div className="content">
        <div className="page-header">
          <div>
            <div className="page-kicker page-kicker-money">
              <Icon name="wallet" size={13} strokeWidth={2.2} /> Money
            </div>
            <h1 className="page-title page-title-row">
              Finance
              <InfoTooltip content="A calm money home — investments, spending, and planning. Numbers stay local-first with sync-ready version metadata." />
            </h1>
          </div>
          <div className="finance-currency" role="group" aria-label="Currency">
            <Select
              label="Currency"
              value={CURRENCY_OPTIONS.some((c) => c.code === currency) ? currency : 'CUSTOM'}
              options={[
                ...CURRENCY_OPTIONS.map((c) => ({ value: c.code, label: c.label })),
                { value: 'CUSTOM', label: 'Custom…' },
              ]}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'CUSTOM') {
                  setCustomCode(currency.length === 3 && !CURRENCY_OPTIONS.some((c) => c.code === currency) ? currency : '');
                  return;
                }
                persist({ ...data, currency: v }, `Currency · ${v}`);
              }}
            />
            {(!CURRENCY_OPTIONS.some((c) => c.code === currency) || customCode !== '') && (
              <Input
                value={customCode || (!CURRENCY_OPTIONS.some((c) => c.code === currency) ? currency : '')}
                maxLength={3}
                placeholder="ISO"
                aria-label="Custom currency code"
                className="finance-currency-custom"
                onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                onBlur={() => {
                  const code = (customCode || currency).trim().toUpperCase();
                  if (/^[A-Z]{3}$/.test(code)) persist({ ...data, currency: code }, `Currency · ${code}`);
                }}
              />
            )}
            <InfoTooltip content="Formats every KPI, ledger row, and coin jar with tabular figures. Defaults from your locale (e.g. INR or USD)." />
          </div>
        </div>

        <div className="finance-summary" aria-label="Finance summary">
          <div className="finance-stat">
            <span className="finance-stat-label">Net / cashflow</span>
            <strong className={`finance-stat-value tabular-nums ${net >= 0 ? 'ok' : 'warn'}`}>{money(net)}</strong>
          </div>
          <div className="finance-stat">
            <span className="finance-stat-label">Invested</span>
            <strong className="finance-stat-value tabular-nums">{money(invested)}</strong>
          </div>
          <div className="finance-stat">
            <span className="finance-stat-label">Spent · {month}</span>
            <strong className="finance-stat-value tabular-nums">{money(spent)}</strong>
          </div>
          <div className="finance-stat muted-stat">
            <span className="finance-stat-label">Above target</span>
            <strong className="finance-stat-value tabular-nums">{money(incomeish)}</strong>
          </div>
          <div className="finance-stat">
            <span className="finance-stat-label">Coin jars</span>
            <strong className="finance-stat-value tabular-nums">{money(jarTotal)}</strong>
          </div>
        </div>

        <SectionTabs
          ariaLabel="Finance sections"
          tabs={[
            { id: 'invest', icon: <Icon name="chart-line" size={14} strokeWidth={2.2} />, label: 'Investments' },
            { id: 'spend', icon: <Icon name="wallet" size={14} strokeWidth={2.2} />, label: 'Spending' },
            { id: 'plan', icon: <Icon name="flag" size={14} strokeWidth={2.2} />, label: 'Other / Planning' },
            { id: 'jars', icon: <Icon name="sparkles" size={14} strokeWidth={2.2} />, label: 'Coin jars' },
          ]}
          active={tab}
          onChange={setTab}
        />

        <div className="stack" style={{ marginTop: 16 }}>
          {tab === 'invest' && (
            <InvestmentsPanel
              holdings={data.holdings}
              onChange={(holdings) => persist({ ...data, holdings }, 'Investments saved')}
            />
          )}
          {tab === 'spend' && (
            <SpendingPanel
              month={month}
              onMonth={setMonth}
              expenses={monthExpenses}
              all={data.expenses}
              currency={currency}
              onChange={(expenses) => persist({ ...data, expenses }, 'Spending saved')}
            />
          )}
          {tab === 'plan' && (
            <PlanningPanel
              plans={data.plans}
              currency={currency}
              onChange={(plans) => persist({ ...data, plans }, 'Planning saved')}
            />
          )}
          {tab === 'jars' && (
            <CoinJarsPanel
              jars={jarsData.jars}
              currency={currency}
              onChange={(jars) =>
                persistJars({ jars, version: (jarsData.version ?? 1) + 1 }, 'Coin jars saved')
              }
            />
          )}
        </div>
      </div>
    </>
  );
}

function InvestmentsPanel({
  holdings,
  onChange,
}: {
  holdings: FinanceHolding[];
  onChange: (next: FinanceHolding[]) => void;
}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<FinanceHolding['kind']>('index');

  const add = () => {
    const label = name.trim();
    if (!label) return;
    onChange([...holdings, { id: newId('h'), name: label, kind, current: 0, target: 0 }]);
    setName('');
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">
          <span className="emoji">📈</span> Holdings &amp; buckets
          <InfoTooltip content="Stocks, index funds, emergency cash — track current vs target." />
        </h2>
      </div>
      <div className="todo-add">
        <Input value={name} placeholder="Add a holding…" aria-label="Holding name" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <Select
          label="Holding kind"
          value={kind}
          options={HOLDING_KINDS.map((k) => ({ value: k.id, label: k.label }))}
          onChange={(e) => setKind(e.target.value as FinanceHolding['kind'])}
        />
        <Button variant="primary" size="sm" onClick={add} disabled={!name.trim()}>
          + Add
        </Button>
      </div>
      {holdings.length === 0 ? (
        <div className="empty-note">No holdings yet — add an emergency fund or index bucket to start.</div>
      ) : (
        <div className="finance-list">
          {holdings.map((h) => {
            const pct = h.target > 0 ? Math.min(100, Math.round((h.current / h.target) * 100)) : 0;
            return (
              <div key={h.id} className="finance-row">
                <div className="finance-row-main">
                  <input
                    className="finance-name"
                    value={h.name}
                    onChange={(e) => onChange(holdings.map((x) => (x.id === h.id ? { ...x, name: e.target.value } : x)))}
                  />
                  <span className="muted" style={{ fontSize: 12 }}>
                    {HOLDING_KINDS.find((k) => k.id === h.kind)?.label}
                  </span>
                </div>
                <label className="finance-num">
                  <span>Current</span>
                  <Input
                    type="number"
                    tabular
                    value={h.current || ''}
                    onChange={(e) =>
                      onChange(holdings.map((x) => (x.id === h.id ? { ...x, current: Number(e.target.value) || 0 } : x)))
                    }
                  />
                </label>
                <label className="finance-num">
                  <span>Target</span>
                  <Input
                    type="number"
                    tabular
                    value={h.target || ''}
                    onChange={(e) =>
                      onChange(holdings.map((x) => (x.id === h.id ? { ...x, target: Number(e.target.value) || 0 } : x)))
                    }
                  />
                </label>
                <div className="finance-bar" title={`${pct}% of target`}>
                  <span style={{ width: `${pct}%` }} />
                </div>
                <button
                  type="button"
                  className="todo-delete"
                  aria-label={`Remove ${h.name}`}
                  onClick={() => onChange(holdings.filter((x) => x.id !== h.id))}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function SpendingPanel({
  month,
  onMonth,
  expenses,
  all,
  currency,
  onChange,
}: {
  month: string;
  onMonth: (m: string) => void;
  expenses: FinanceExpense[];
  all: FinanceExpense[];
  currency: string;
  onChange: (next: FinanceExpense[]) => void;
}) {
  const money = (n: number) => formatMoney(n, currency);
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState('General');
  const [amount, setAmount] = useState('');

  const add = () => {
    const name = label.trim();
    const n = Number(amount);
    if (!name || !Number.isFinite(n) || n < 0) return;
    onChange([...all, { id: newId('e'), label: name, category: category.trim() || 'General', amount: n, month }]);
    setLabel('');
    setAmount('');
  };

  const cats = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">
          <span className="emoji">🧾</span> Spending
          <InfoTooltip content="Quick categorized expenses for the selected month." />
        </h2>
        <input type="month" value={month} aria-label="Month filter" onChange={(e) => onMonth(e.target.value)} />
      </div>
      <div className="todo-add">
        <Input value={label} placeholder="What did you spend on?" aria-label="Expense label" onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <Input value={category} placeholder="Category" aria-label="Category" style={{ maxWidth: 120 }} onChange={(e) => setCategory(e.target.value)} />
        <Input type="number" tabular value={amount} placeholder="Amount" aria-label="Amount" style={{ maxWidth: 100 }} onChange={(e) => setAmount(e.target.value)} />
        <Button variant="primary" size="sm" onClick={add} disabled={!label.trim() || amount === ''}>
          + Add
        </Button>
      </div>
      {cats.length > 0 && (
        <div className="finance-cats">
          {cats.map(([c, total]) => (
            <span key={c} className="finance-cat-pill">
              {c} · {money(total)}
            </span>
          ))}
        </div>
      )}
      {expenses.length === 0 ? (
        <div className="empty-note">No spending logged for this month yet.</div>
      ) : (
        <div className="finance-list">
          {expenses.map((e) => (
            <div key={e.id} className="finance-row compact">
              <input
                className="finance-name"
                value={e.label}
                onChange={(ev) =>
                  onChange(all.map((x) => (x.id === e.id ? { ...x, label: ev.target.value } : x)))
                }
              />
              <span className="muted" style={{ fontSize: 12 }}>{e.category}</span>
              <strong>{money(e.amount)}</strong>
              <button
                type="button"
                className="todo-delete"
                aria-label={`Remove ${e.label}`}
                onClick={() => onChange(all.filter((x) => x.id !== e.id))}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function PlanningPanel({
  plans,
  currency,
  onChange,
}: {
  plans: FinancePlanItem[];
  currency: string;
  onChange: (next: FinancePlanItem[]) => void;
}) {
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<FinancePlanItem['kind']>('bill');

  const add = () => {
    const name = label.trim();
    if (!name) return;
    onChange([...plans, { id: newId('p'), label: name, kind, amount: 0, done: false }]);
    setLabel('');
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">
          <span className="emoji">🗂️</span> Other / Planning
          <InfoTooltip content="Bills, sinking funds, taxes, debt, and goals — keep the long list short." />
        </h2>
      </div>
      <div className="todo-add">
        <Input value={label} placeholder="Add a plan item…" aria-label="Plan item" onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <Select
          label="Plan kind"
          value={kind}
          options={PLAN_KINDS.map((k) => ({ value: k.id, label: k.label }))}
          onChange={(e) => setKind(e.target.value as FinancePlanItem['kind'])}
        />
        <Button variant="primary" size="sm" onClick={add} disabled={!label.trim()}>
          + Add
        </Button>
      </div>
      {plans.length === 0 ? (
        <div className="empty-note">Nothing planned yet — rent, insurance, or a sinking fund for gifts.</div>
      ) : (
        <div className="finance-list">
          {plans.map((p) => (
            <div key={p.id} className={`finance-row compact ${p.done ? 'done' : ''}`}>
              <button
                type="button"
                className={`todo-check ${p.done ? 'done' : ''}`}
                aria-pressed={Boolean(p.done)}
                onClick={() => onChange(plans.map((x) => (x.id === p.id ? { ...x, done: !x.done } : x)))}
              >
                {p.done ? '✓' : ''}
              </button>
              <input
                className="finance-name"
                value={p.label}
                onChange={(e) => onChange(plans.map((x) => (x.id === p.id ? { ...x, label: e.target.value } : x)))}
              />
              <span className="muted" style={{ fontSize: 12 }}>{PLAN_KINDS.find((k) => k.id === p.kind)?.label}</span>
              <Input
                type="number"
                tabular
                className="finance-inline-num"
                value={p.amount || ''}
                aria-label="Amount"
                onChange={(e) =>
                  onChange(plans.map((x) => (x.id === p.id ? { ...x, amount: Number(e.target.value) || 0 } : x)))
                }
              />
              <button
                type="button"
                className="todo-delete"
                aria-label={`Remove ${p.label}`}
                onClick={() => onChange(plans.filter((x) => x.id !== p.id))}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function CoinJarsPanel({
  jars,
  currency,
  onChange,
}: {
  jars: CoinJar[];
  currency: string;
  onChange: (next: CoinJar[]) => void;
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">
          <span className="emoji">🪙</span> Coin jars
          <InfoTooltip content="Save jars fill toward a target; spend jars start full and drain as you log. Amounts use your Finance currency." />
        </h2>
        <Button
          size="sm"
          variant="primary"
          onClick={() => onChange([...jars, emptyCoinJar({ title: `Jar ${jars.length + 1}`, currency })])}
        >
          + New jar
        </Button>
      </div>
      {jars.length === 0 ? (
        <div className="empty-note">No jars yet — add a save goal or a spend budget jar.</div>
      ) : (
        <div className="coin-jars-grid">
          {jars.map((jar) => (
            <CoinJarCard
              key={jar.id}
              jar={{ ...jar, currency }}
              onChange={(next) => onChange(jars.map((j) => (j.id === jar.id ? { ...next, currency } : j)))}
              onRemove={() => onChange(jars.filter((j) => j.id !== jar.id))}
              hideCurrency
            />
          ))}
        </div>
      )}
    </section>
  );
}
