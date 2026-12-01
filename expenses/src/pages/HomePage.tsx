import { Link } from 'react-router';
import { LineChart } from '../components/LineChart';
import { PageState, ready } from '../components/PageState';
import { RangeControl, useRange } from '../components/RangeControl';
import { StatCard } from '../components/StatCard';
import { averageSaved, inRange, latest, saved, savedInYearOfLatest, savingsRate, type Month, type Range } from '../lib/derive';
import { formatMoney, formatMonth, formatPercent } from '../lib/format';
import { useMonths } from '../lib/useMonths';
import '../styles/pages.css';

export const SERIES_INCOME_SPENT = [
  { key: 'income', label: 'Income', color: '#4ade80' },
  { key: 'spent', label: 'Spent', color: '#fca5a5' },
];

export const tone = (n: number) => (n < 0 ? 'neg' : 'pos');

export function HomePage() {
  const state = useMonths();
  const [range, setRange] = useRange();
  return (
    <>
      <div className="page-head">
        <h1>Home</h1>
        {ready(state) && <RangeControl value={range} onChange={setRange} />}
      </div>
      {ready(state) ? <HomeBody months={state.data} range={range} /> : <PageState {...state} />}
    </>
  );
}

function HomeBody({ months, range }: { months: Month[]; range: Range }) {
  const last = latest(months)!;
  const shown = inRange(months, range);
  const lastSaved = saved(last);
  const avg = averageSaved(shown);
  const year = savedInYearOfLatest(months);
  const items = [...last.items].sort((a, b) => b.amount - a.amount);

  return (
    <div className="page">
      <div className="stats">
        <StatCard label="Last month saved">
          <div className={`stat-value ${tone(lastSaved)}`}>{formatMoney(lastSaved)}</div>
          <div className="muted">{formatMonth(last.ym, 'long')}</div>
        </StatCard>
        <StatCard label="Savings rate" value={formatPercent(savingsRate(last))}>
          <div className="muted">of {formatMoney(last.income)} income</div>
        </StatCard>
        <StatCard label="Average saved">
          <div className={`stat-value ${tone(avg ?? 0)}`}>{avg === null ? '-' : formatMoney(avg)}</div>
          <div className="muted">per month, last {shown.length} months</div>
        </StatCard>
        <StatCard label="Saved this year">
          <div className={`stat-value ${tone(year)}`}>{formatMoney(year)}</div>
          <div className="muted">{last.ym.slice(0, 4)} so far</div>
        </StatCard>
      </div>

      <section className="card" aria-label="Income and spending chart">
        <h2>Income and spending</h2>
        <LineChart
          label={`Income and spending per month, ${formatMonth(shown[0].ym, 'long')} to ${formatMonth(last.ym, 'long')}`}
          points={shown.map((m) => ({ x: m.ym, series: { income: m.income, spent: m.spent } }))}
          series={SERIES_INCOME_SPENT}
          fillBetween={['income', 'spent']}
        />
      </section>

      <section className="card" aria-label={formatMonth(last.ym, 'long')}>
        <div className="card-head">
          <h2>{formatMonth(last.ym, 'long')}</h2>
          <Link to={`/months/${last.ym}`}>Open month</Link>
        </div>
        {items.length ? (
          <ul className="item-list">
            {items.map((i) => (
              <li key={i.id}>
                <span className="item-main">
                  <span className="item-label">{i.label}</span>
                  <span className="item-cat">{i.category}</span>
                </span>
                <span className={i.amount < 0 ? 'amount pos' : 'amount'}>{formatMoney(i.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No itemized costs this month.</p>
        )}
      </section>
    </div>
  );
}
