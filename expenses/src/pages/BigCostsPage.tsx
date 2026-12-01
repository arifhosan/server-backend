import { useState } from 'react';
import { Link } from 'react-router';
import { PageState, ready } from '../components/PageState';
import { RangeControl, useRange } from '../components/RangeControl';
import { bigCosts, inRange, type Month, type Range } from '../lib/derive';
import { formatMoney, formatMonth, parseAmount } from '../lib/format';
import { getPref, setPref } from '../lib/prefs';
import { useMonths } from '../lib/useMonths';
import '../styles/pages.css';
import '../styles/trends.css';
import '../styles/add.css';

const DEFAULT_THRESHOLD = 500;
const DEFAULT_HIDE = 'BD, Bangladesh';

export function BigCostsPage() {
  const state = useMonths();
  const [range, setRange] = useRange();
  return (
    <>
      <div className="page-head">
        <h1>Big costs</h1>
        {ready(state) && <RangeControl value={range} onChange={setRange} />}
      </div>
      {ready(state) ? <Body months={state.data} range={range} /> : <PageState {...state} />}
    </>
  );
}

function Body({ months, range }: { months: Month[]; range: Range }) {
  const [over, setOver] = useState(() => String(getPref<number>('bigThreshold', DEFAULT_THRESHOLD)));
  const [hide, setHide] = useState(() => getPref<string>('bigHide', DEFAULT_HIDE));
  const threshold = parseAmount(over) ?? DEFAULT_THRESHOLD;
  const rows = bigCosts(inRange(months, range), threshold, hide.split(','));

  return (
    <div className="page">
      <section className="card filters" aria-label="Filters">
        <label className="label">
          Over
          <input
            className="field"
            type="text"
            inputMode="decimal"
            value={over}
            onChange={(e) => {
              setOver(e.target.value);
              const n = parseAmount(e.target.value);
              if (n !== null) setPref('bigThreshold', n);
            }}
          />
        </label>
        <label className="label">
          Hide labels containing
          <input
            className="field"
            type="text"
            value={hide}
            placeholder="comma-separated words"
            onChange={(e) => {
              setHide(e.target.value);
              setPref('bigHide', e.target.value);
            }}
          />
        </label>
      </section>

      <section className="card" aria-label="Big costs list">
        <h2>
          {rows.length} cost{rows.length === 1 ? '' : 's'} over {formatMoney(threshold)}
        </h2>
        <ul className="item-list" aria-label="Big costs">
          {rows.map(({ ym, item }) => (
            <li key={`${ym}-${item.id}`}>
              <span className="item-main">
                <span className="item-label">{item.label}</span>
                <span className="item-sub">
                  {item.category} ·{' '}
                  <Link to={`/months/${ym}`} className="item-sub">
                    {formatMonth(ym, 'long')}
                  </Link>
                </span>
              </span>
              <span className="amount">{formatMoney(item.amount)}</span>
            </li>
          ))}
        </ul>
        {!rows.length && <p className="muted">Nothing over the threshold in this range.</p>}
      </section>
    </div>
  );
}
