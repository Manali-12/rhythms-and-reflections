import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { InfoTooltip } from '../../components/InfoTooltip';
import { RollNum } from '../../components/RollNum';
import { Button, Input, Select } from '../../components/ui';
import type { CoinJar, CoinJarMode, CoinJarTxn } from '../../api/settings';
import { detectLocaleCurrency, formatMoney as formatMoneyLib } from '../../lib/currency';

function newId(prefix: string) {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${prefix}_${Date.now().toString(36)}`;
}

export function formatMoney(n: number, currency = 'USD') {
  return formatMoneyLib(n, currency);
}

/** Net logged amount (sum of txn amounts). */
export function jarLogged(jar: CoinJar): number {
  return jar.transactions.reduce((s, t) => s + (t.amount || 0), 0);
}

/** Balance toward goal: save fills up; spend drains from target. */
export function jarBalance(jar: CoinJar): number {
  const logged = jarLogged(jar);
  if (jar.mode === 'spend') return Math.max(0, jar.targetAmount - logged);
  return Math.min(jar.targetAmount, logged);
}

export function jarCoinCount(jar: CoinJar): { whole: number; partial: number } {
  const bal = jarBalance(jar);
  const v = Math.max(1, jar.coinValue || 1);
  const whole = Math.floor(bal / v);
  const partial = (bal % v) / v;
  return { whole, partial };
}

export function emptyCoinJar(partial?: Partial<CoinJar>): CoinJar {
  const now = new Date().toISOString();
  return {
    id: partial?.id ?? newId('jar'),
    title: partial?.title ?? 'Coin jar',
    mode: partial?.mode ?? 'save',
    targetAmount: partial?.targetAmount ?? 25000,
    coinValue: partial?.coinValue ?? 200,
    currency: partial?.currency ?? detectLocaleCurrency(),
    transactions: partial?.transactions ?? [],
    createdAt: partial?.createdAt ?? now,
    updatedAt: partial?.updatedAt ?? now,
  };
}

type Props = {
  jar: CoinJar;
  onChange: (next: CoinJar) => void;
  onRemove?: () => void;
  /** Compact card for Year strip. */
  compact?: boolean;
  /** Hide per-jar currency when Finance owns the selector. */
  hideCurrency?: boolean;
};

export function CoinJarCard({ jar, onChange, onRemove, compact, hideCurrency }: Props) {
  const reduce = useReducedMotion();
  const [logOpen, setLogOpen] = useState(false);
  const [amount, setAmount] = useState(String(jar.coinValue || 200));
  const [note, setNote] = useState('');
  const [uiMode, setUiMode] = useState(() => document.documentElement.dataset.mode || 'calm');

  useEffect(() => {
    const obs = new MutationObserver(() => setUiMode(document.documentElement.dataset.mode || 'calm'));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
    return () => obs.disconnect();
  }, []);

  const logged = jarLogged(jar);
  const balance = jarBalance(jar);
  const { whole, partial } = jarCoinCount(jar);
  const maxCoins = Math.max(1, Math.ceil(jar.targetAmount / Math.max(1, jar.coinValue)));
  const pct = jar.targetAmount > 0 ? Math.min(100, Math.round((balance / jar.targetAmount) * 100)) : 0;
  const remaining = Math.max(0, jar.mode === 'save' ? jar.targetAmount - logged : balance);

  const punchy = uiMode === 'punchy';
  const coinMotion = reduce
    ? { duration: 0 }
    : punchy
      ? { type: 'spring' as const, stiffness: 380, damping: 18, mass: 0.65 }
      : { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const };

  const displayCoins = useMemo(() => {
    const n = Math.min(whole, 48);
    return Array.from({ length: n }, (_, i) => i);
  }, [whole]);

  const patch = (upd: Partial<CoinJar>) =>
    onChange({ ...jar, ...upd, updatedAt: new Date().toISOString() });

  const logAmount = () => {
    const n = Math.abs(Number(amount) || 0);
    if (!n) return;
    const txn: CoinJarTxn = {
      id: newId('txn'),
      amount: n,
      note: note.trim() || undefined,
      at: new Date().toISOString(),
    };
    patch({ transactions: [txn, ...jar.transactions] });
    setNote('');
    setAmount(String(jar.coinValue || 200));
  };

  const undoTxn = (id: string) => patch({ transactions: jar.transactions.filter((t) => t.id !== id) });

  if (compact) {
    return (
      <div className="coin-jar-compact">
        <div className="coin-jar-compact-head">
          <span aria-hidden="true">{jar.mode === 'save' ? '🪙' : '💸'}</span>
          <strong>{jar.title}</strong>
        </div>
        <div className="coin-jar-compact-nums tabular-nums">
          <RollNum value={balance}>{formatMoney(balance, jar.currency)}</RollNum>
          <span className="muted"> / {formatMoney(jar.targetAmount, jar.currency)}</span>
        </div>
        <div className="coin-jar-meter" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </div>
        <div className="muted" style={{ fontSize: 12 }}>
          {whole} coin{whole === 1 ? '' : 's'}
          {partial > 0.05 ? ` + partial` : ''} · {jar.mode === 'save' ? 'saved' : 'left'}
        </div>
      </div>
    );
  }

  return (
    <section className={`coin-jar-card mode-${jar.mode}`}>
      <div className="coin-jar-head">
        <div className="coin-jar-titles">
          <Input
            className="coin-jar-title"
            value={jar.title}
            aria-label="Jar title"
            onChange={(e) => patch({ title: e.target.value })}
          />
          <InfoTooltip
            content={
              jar.mode === 'save'
                ? 'Save mode: log deposits to fill the jar toward your target.'
                : 'Spend mode: jar starts full at the target; logging spends drains coins.'
            }
          />
        </div>
        <div className="coin-jar-tools">
          <Select
            label="Jar mode"
            value={jar.mode}
            options={[
              { value: 'save', label: 'Save' },
              { value: 'spend', label: 'Spend' },
            ]}
            onChange={(e) => patch({ mode: e.target.value as CoinJarMode })}
          />
          {onRemove && (
            <button type="button" className="ui-icon-btn danger" aria-label="Remove jar" onClick={onRemove}>
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="coin-jar-config">
        <label className="finance-num">
          <span>Target</span>
          <Input
            type="number"
            tabular
            value={jar.targetAmount || ''}
            onChange={(e) => patch({ targetAmount: Math.max(0, Number(e.target.value) || 0) })}
          />
        </label>
        <label className="finance-num">
          <span>Coin value</span>
          <Input
            type="number"
            tabular
            value={jar.coinValue || ''}
            onChange={(e) => patch({ coinValue: Math.max(1, Number(e.target.value) || 1) })}
          />
        </label>
        {!hideCurrency && (
          <label className="finance-num">
            <span>Currency</span>
            <Input
              value={jar.currency}
              maxLength={3}
              aria-label="Currency code"
              onChange={(e) => patch({ currency: e.target.value.toUpperCase() || detectLocaleCurrency() })}
            />
          </label>
        )}
      </div>

      <div className="coin-jar-visual">
        <svg className="coin-jar-svg" viewBox="0 0 120 140" aria-hidden="true">
          <defs>
            <clipPath id={`jar-clip-${jar.id}`}>
              <path d="M28 28h64l6 10v78a14 14 0 0 1-14 14H36a14 14 0 0 1-14-14V38z" />
            </clipPath>
          </defs>
          <path
            className="coin-jar-outline"
            d="M34 18h52l8 12v86a18 18 0 0 1-18 18H44a18 18 0 0 1-18-18V30z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <rect x="30" y="14" width="60" height="10" rx="3" className="coin-jar-rim" />
          <g clipPath={`url(#jar-clip-${jar.id})`}>
            <motion.rect
              className="coin-jar-fill"
              x="28"
              width="64"
              initial={false}
              animate={{
                y: 28 + (96 * (1 - pct / 100)),
                height: 96 * (pct / 100),
              }}
              transition={coinMotion}
            />
          </g>
        </svg>

        <div className="coin-jar-coins" aria-label={`${whole} coins`}>
          <AnimatePresence initial={false}>
            {displayCoins.map((i) => (
              <motion.span
                key={`${jar.id}-c-${i}`}
                className="coin-token"
                initial={reduce ? false : { scale: 0, y: 8, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={reduce ? undefined : { scale: 0.4, opacity: 0 }}
                transition={coinMotion}
                style={{ zIndex: i }}
              />
            ))}
          </AnimatePresence>
          {partial > 0.05 && (
            <span className="coin-token partial" style={{ opacity: 0.35 + partial * 0.65 }} title="Partial coin" />
          )}
          {whole > 48 && <span className="coin-overflow muted">+{whole - 48}</span>}
        </div>

        <div className="coin-jar-stats">
          <div className="coin-jar-balance tabular-nums">
            <RollNum value={balance}>{formatMoney(balance, jar.currency)}</RollNum>
            <span className="muted"> / {formatMoney(jar.targetAmount, jar.currency)}</span>
          </div>
          <div className="muted" style={{ fontSize: 12.5 }}>
            {jar.mode === 'save' ? 'Saved' : 'Remaining'} · {whole}/{maxCoins} coins
            {partial > 0.05 ? ` · ${Math.round(partial * 100)}% partial` : ''}
          </div>
          <div className="coin-jar-meter">
            <span style={{ width: `${pct}%` }} />
          </div>
          <div className="muted tabular-nums" style={{ fontSize: 12 }}>
            {formatMoney(remaining, jar.currency)} to go
          </div>
        </div>
      </div>

      <div className="coin-jar-log-row">
        <Input
          type="number"
          tabular
          value={amount}
          aria-label="Log amount"
          placeholder={String(jar.coinValue)}
          onChange={(e) => setAmount(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && logAmount()}
        />
        <Input value={note} placeholder="Note (optional)" aria-label="Txn note" onChange={(e) => setNote(e.target.value)} />
        <Button variant="primary" size="sm" onClick={logAmount}>
          {jar.mode === 'save' ? '+ Deposit' : '− Spend'}
        </Button>
      </div>

      <button type="button" className="ui-add-btn" onClick={() => setLogOpen((v) => !v)}>
        {logOpen ? 'Hide log' : `Transaction log (${jar.transactions.length})`}
      </button>
      {logOpen && (
        <div className="coin-jar-log">
          {jar.transactions.length === 0 ? (
            <div className="empty-note">No transactions yet.</div>
          ) : (
            jar.transactions.map((t) => (
              <div key={t.id} className="coin-jar-txn">
                <span className="tabular-nums">{formatMoney(t.amount, jar.currency)}</span>
                <span className="muted" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {t.note || new Date(t.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
                <button type="button" className="ui-icon-btn" aria-label="Undo" title="Undo" onClick={() => undoTxn(t.id)}>
                  ↩
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
