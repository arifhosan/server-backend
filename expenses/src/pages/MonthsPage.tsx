import { Link } from 'react-router';
import { PageState, ready } from '../components/PageState';
import { basicCost, itemsTotal, saved, yearTotals, type Month } from '../lib/derive';
import { formatMoney, formatMonth } from '../lib/format';
import { useMonths } from '../lib/useMonths';
import { tone } from './HomePage';
import '../styles/pages.css';
import '../styles/months.css';

export function MonthsPage() {
  const state = useMonths();
  return (
    <>
      <div className="page-head">
        <h1>Months</h1>
      </div>
      {ready(state) ? <MonthList months={state.data} /> : <PageState {...state} />}
    </>
  );
}

function MonthList({ months }: { months: Month[] }) {
  const years = yearTotals(months).reverse();
  return (
    <div className="page">
      {years.map((y) => {
        const inYear = months.filter((m) => m.ym.startsWith(String(y.year))).reverse();
        return (
          <section key={y.year} className="card year" aria-label={String(y.year)}>
            <div className="year-head" data-testid="year-total">
              <h2>{y.year}</h2>
              <dl className="year-nums">
                <div>
                  <dt>Income</dt>
                  <dd>{formatMoney(y.income)}</dd>
                </div>
                <div>
                  <dt>Spent</dt>
                  <dd>{formatMoney(y.spent)}</dd>
                </div>
                <div>
                  <dt>Saved</dt>
                  <dd className={tone(y.saved)}>{formatMoney(y.saved)}</dd>
                </div>
              </dl>
            </div>
            <ul className="month-rows">
              {inYear.map((m) => (
                <li key={m.ym}>
                  <MonthRow m={m} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function MonthRow({ m }: { m: Month }) {
  const s = saved(m);
  const itemized = Math.max(0, itemsTotal(m));
  const basic = Math.max(0, basicCost(m));
  const itemShare = basic + itemized > 0 ? (itemized / (basic + itemized)) * 100 : 0;
  return (
    <Link to={`/months/${m.ym}`} className="month-row">
      <span className="mr-name">{formatMonth(m.ym, 'long')}</span>
      <span className="mr-spent">
        <span className="mr-cap">Spent</span> {formatMoney(m.spent)}
      </span>
      <span className="mr-saved">
        <span className="mr-cap">Saved</span> <span className={tone(s)}>{formatMoney(s)}</span>
      </span>
      <span className="mr-bar" aria-hidden="true" title="Basic cost and itemized costs">
        <span className="mr-basic" style={{ width: `${100 - itemShare}%` }} />
        <span className="mr-items" style={{ width: `${itemShare}%` }} />
      </span>
    </Link>
  );
}
