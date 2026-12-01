import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { api, ApiError, json } from '../api/client';
import type { CategoryOut, MonthOut, PutMonthBody } from '../api/types';
import { CategoryPicker } from '../components/CategoryPicker';
import { ErrorState } from '../components/ErrorState';
import { ManageCategories } from '../components/ManageCategories';
import { Spinner } from '../components/Spinner';
import { YM_RE, currentYm, shiftYm } from '../lib/derive';
import { formatMoney, formatMonth, parseAmount } from '../lib/format';
import { useApi } from '../lib/useApi';
import '../styles/pages.css';
import '../styles/add.css';

interface Row {
  key: number;
  label: string;
  category: string;
  amount: string;
}
type Errors = Record<string, string>;

const AMOUNT_HINT = 'Enter an amount, like 12,50 or -40';
let nextKey = 1;
const row = (r: Partial<Row> = {}): Row => ({ key: nextKey++, label: '', category: '', amount: '', ...r });

export function AddMonthPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const now = currentYm();
  const asked = params.get('month');
  const ym = asked && YM_RE.test(asked) ? asked : now;
  const maxYm = shiftYm(now, 1);

  const cats = useApi<CategoryOut[]>('/expenses/categories');
  const [loaded, setLoaded] = useState<{ ym: string; exists: boolean } | null>(null);
  const [loadError, setLoadError] = useState<{ ym: string; error: ApiError } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [income, setIncome] = useState('');
  const [spent, setSpent] = useState('');
  const [note, setNote] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [manage, setManage] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    const ctl = new AbortController();
    const fill = (m: MonthOut | null) => {
      setIncome(m?.income ?? '');
      setSpent(m?.totalSpending ?? '');
      setNote(m?.note ?? '');
      setRows((m?.items ?? []).map((i) => row({ label: i.label, category: i.category, amount: i.amount })));
      setErrors({});
      setServerError('');
      setDirty(false);
      setLoaded({ ym, exists: !!m });
    };
    api<MonthOut>(`/expenses/months/${ym}`, { signal: ctl.signal }).then(fill, (e) => {
      if (ctl.signal.aborted) return;
      if (e instanceof ApiError && e.status === 404) fill(null);
      // Never fall back to an empty form here: saving it would replace the month we could not read.
      else setLoadError({ ym, error: e instanceof ApiError ? e : new ApiError(0, 'Could not load this month.') });
    });
    return () => ctl.abort();
  }, [ym, attempt]);

  // Closing or reloading the tab with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /** After a category rename, rows in this form follow it, so Save does not write the old name back. */
  const renamed = (from: string, to: string) => {
    setRows((rs) => rs.map((r) => (r.category === from ? { ...r, category: to } : r)));
    cats.reload();
  };

  const change = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setDirty(true);
  };
  const setRow = (key: number, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setDirty(true);
  };

  const go = (target: string) => {
    if (dirty && !window.confirm('Discard the changes to this month?')) return;
    setParams({ month: target });
  };

  // live summary from whatever parses
  const inc = parseAmount(income) ?? 0;
  const sp = parseAmount(spent) ?? 0;
  const itemized = rows.reduce((s, r) => s + (parseAmount(r.amount) ?? 0), 0);

  function validate(): PutMonthBody | null {
    const e: Errors = {};
    const money = (key: string, v: string, what: string) => {
      const n = parseAmount(v);
      if (n === null) e[key] = `Enter ${what}, like 3.425,86`;
      else if (n < 0) e[key] = 'Cannot be negative';
      else if (n > 1_000_000) e[key] = 'At most 1,000,000';
      return n ?? 0;
    };
    const incomeN = money('income', income, 'income');
    const spentN = money('spent', spent, 'total spending');
    const items = rows.map((r, i) => {
      const n = parseAmount(r.amount);
      if (!r.label.trim()) e[`label-${i}`] = 'Enter a label';
      if (!r.category.trim()) e[`cat-${i}`] = 'Pick a category';
      if (n === null) e[`amount-${i}`] = AMOUNT_HINT;
      else if (n === 0) e[`amount-${i}`] = 'An amount cannot be 0';
      else if (Math.abs(n) > 1_000_000) e[`amount-${i}`] = 'At most 1,000,000';
      return { label: r.label.trim(), category: r.category.trim(), amount: n ?? 0 };
    });
    if (note.length > 500) e.note = 'At most 500 characters';
    setErrors(e);
    if (Object.keys(e).length) return null;
    return { income: incomeN, totalSpending: spentN, note: note.trim() || null, items };
  }

  async function save(ev: FormEvent) {
    ev.preventDefault();
    if (savingRef.current) return;
    const body = validate();
    if (!body) return;
    savingRef.current = true;
    setSaving(true);
    setServerError('');
    try {
      await api(`/expenses/months/${ym}`, json('PUT', body));
      setDirty(false);
      navigate(`/months/${ym}`);
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : 'Could not save. Try again.');
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete ${formatMonth(ym, 'long')} and all its costs?`)) return;
    try {
      await api(`/expenses/months/${ym}`, json('DELETE'));
      navigate('/months');
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : 'Could not delete. Try again.');
    }
  }

  const err = (key: string) => ({
    'aria-invalid': !!errors[key],
    'aria-describedby': errors[key] ? `${key}-err` : undefined,
  });
  const errText = (k: string) =>
    errors[k] ? (
      <span id={`${k}-err`} className="field-err">
        {errors[k]}
      </span>
    ) : null;

  return (
    <>
      <div className="page-head add-head">
        <button type="button" className="btn btn-icon" aria-label="Previous month" onClick={() => go(shiftYm(ym, -1))}>
          ‹
        </button>
        <h1>{formatMonth(ym, 'long')}</h1>
        <button type="button" className="btn btn-icon" aria-label="Next month" disabled={ym >= maxYm} onClick={() => go(shiftYm(ym, 1))}>
          ›
        </button>
      </div>

      {loadError?.ym === ym ? (
        <ErrorState
          error={loadError.error}
          onRetry={() => {
            setLoadError(null);
            setAttempt((a) => a + 1);
          }}
        />
      ) : loaded?.ym !== ym ? (
        <Spinner />
      ) : (
        <form className="page add-form" onSubmit={(e) => void save(e)} noValidate aria-label="Month">
          <section className="card">
            <div className="money-grid">
              <label className="label">
                Income
                <input className="field num" type="text" inputMode="decimal" autoComplete="off" value={income} onChange={(e) => change(setIncome)(e.target.value)} {...err('income')} />
                {errText('income')}
              </label>
              <label className="label">
                Total spending
                <input className="field num" type="text" inputMode="decimal" autoComplete="off" value={spent} onChange={(e) => change(setSpent)(e.target.value)} {...err('spent')} />
                {errText('spent')}
              </label>
            </div>
          </section>

          <section className="card" aria-label="Itemized costs">
            <div className="card-head">
              <h2>Itemized costs</h2>
              <button type="button" className="link-btn" onClick={() => setManage((m) => !m)} aria-expanded={manage}>
                Manage categories
              </button>
            </div>
            <p className="muted small">The notable costs inside total spending. A negative amount is a refund.</p>
            <ol className="cost-rows">
              {rows.map((r, i) => {
                const n = i + 1;
                const amount = parseAmount(r.amount);
                return (
                  <li key={r.key} className="cost-row">
                    <input className="field cost-label" type="text" maxLength={100} placeholder="Label" aria-label={`Label ${n}`} value={r.label} onChange={(e) => setRow(r.key, { label: e.target.value })} {...err(`label-${i}`)} />
                    <span className="cost-cat">
                      <CategoryPicker
                        label={`Category ${n}`}
                        value={r.category}
                        options={cats.data ?? []}
                        onChange={(v) => setRow(r.key, { category: v })}
                        invalid={!!errors[`cat-${i}`]}
                        describedBy={errors[`cat-${i}`] ? `cat-${i}-err` : undefined}
                      />
                    </span>
                    <input
                      className={amount !== null && amount < 0 ? 'field num cost-amount refund' : 'field num cost-amount'}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="Amount"
                      aria-label={`Amount ${n}`}
                      value={r.amount}
                      onChange={(e) => setRow(r.key, { amount: e.target.value })}
                      {...err(`amount-${i}`)}
                    />
                    <button type="button" className="btn btn-icon cost-remove" aria-label={`Remove cost ${n}`} onClick={() => { setRows((rs) => rs.filter((x) => x.key !== r.key)); setDirty(true); }}>
                      ×
                    </button>
                    <span className="cost-errs">
                      {errText(`label-${i}`)}
                      {errText(`cat-${i}`)}
                      {errText(`amount-${i}`)}
                    </span>
                  </li>
                );
              })}
            </ol>
            <button type="button" className="btn" onClick={() => { setRows((rs) => [...rs, row()]); setDirty(true); }}>
              <span aria-hidden="true">+ </span>Add cost
            </button>
            <label className="label note-field">
              Note
              <input className="field" type="text" maxLength={500} placeholder="optional" value={note} onChange={(e) => change(setNote)(e.target.value)} {...err('note')} />
              {errText('note')}
            </label>
          </section>

          {manage && <ManageCategories categories={cats.data ?? []} onRenamed={renamed} />}

          <section className="card summary" aria-label="Summary">
            <dl data-testid="summary">
              <div>
                <dt>Saved</dt>
                <dd className={inc - sp < 0 ? 'neg' : 'pos'}>{formatMoney(inc - sp)}</dd>
              </div>
              <div>
                <dt>Basic cost</dt>
                <dd>{formatMoney(sp - itemized)}</dd>
              </div>
            </dl>
            {itemized > sp && <p className="warn-text">Itemized costs are more than total spending</p>}
            {serverError && (
              <div role="alert" className="alert">
                {serverError}
              </div>
            )}
            <div className="actions">
              <button type="submit" className="primary" disabled={saving}>
                Save month
              </button>
              {loaded?.exists && (
                <button type="button" className="btn btn-danger" onClick={() => void remove()}>
                  Delete month
                </button>
              )}
            </div>
          </section>
        </form>
      )}
    </>
  );
}
