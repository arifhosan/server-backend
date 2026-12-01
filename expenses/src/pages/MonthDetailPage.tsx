import { Link, useParams } from 'react-router';
import { Donut } from '../components/Donut';
import { EmptyState } from '../components/EmptyState';
import { PageState, ready } from '../components/PageState';
import { basicCost, categoryTotals, saved, type Month } from '../lib/derive';
import { formatMoney, formatMonth } from '../lib/format';
import { useMonths } from '../lib/useMonths';
import { tone } from './HomePage';
import '../styles/pages.css';
import '../styles/months.css';

export function MonthDetailPage() {
  const { ym = '' } = useParams();
  const state = useMonths();
  if (!ready(state)) return <PageState {...state} />;
  const months = state.data;
  const idx = months.findIndex((m) => m.ym === ym);
  if (idx < 0)
    return (
      <EmptyState title="No data for this month">
        <Link to={`/add?month=${ym}`} className="primary-link">
          Add {formatMonth(ym, 'long')}
        </Link>
      </EmptyState>
    );
  return <Detail m={months[idx]} prev={months[idx - 1]} next={months[idx + 1]} />;
}

function Detail({ m, prev, next }: { m: Month; prev?: Month; next?: Month }) {
  const name = formatMonth(m.ym, 'long');
  const s = saved(m);
  return (
    <>
      <div className="page-head">
        <h1>{name}</h1>
        <div className="month-nav">
          {prev && (
            <Link to={`/months/${prev.ym}`} className="btn" aria-label={`Previous: ${formatMonth(prev.ym, 'long')}`}>
              ‹ {formatMonth(prev.ym, 'short')}
            </Link>
          )}
          {next && (
            <Link to={`/months/${next.ym}`} className="btn" aria-label={`Next: ${formatMonth(next.ym, 'long')}`}>
              {formatMonth(next.ym, 'short')} ›
            </Link>
          )}
          <Link to={`/add?month=${m.ym}`} className="btn btn-primary">
            Edit
          </Link>
        </div>
      </div>
      <div className="page">
        <dl className="stats month-numbers" data-testid="month-numbers">
          <div className="stat">
            <dt className="stat-label">Income</dt>
            <dd className="stat-value">{formatMoney(m.income)}</dd>
          </div>
          <div className="stat">
            <dt className="stat-label">Spent</dt>
            <dd className="stat-value">{formatMoney(m.spent)}</dd>
          </div>
          <div className="stat">
            <dt className="stat-label">Saved</dt>
            <dd className={`stat-value ${tone(s)}`}>{formatMoney(s)}</dd>
          </div>
          <div className="stat">
            <dt className="stat-label">Basic cost</dt>
            <dd className="stat-value">{formatMoney(basicCost(m))}</dd>
          </div>
        </dl>
        {m.note && (
          <section className="card" aria-label="Note">
            <p className="note-text">{m.note}</p>
          </section>
        )}
        <section className="card" aria-label="Itemized costs of the month">
          <h2>Itemized costs</h2>
          {m.items.length ? (
            <>
              <Donut
                label={`Itemized costs of ${name} by category`}
                slices={categoryTotals([m]).map((c) => ({ key: c.category, value: c.total }))}
              />
              <ul className="item-list item-list-spaced" aria-label="Itemized costs">
                {m.items.map((i) => (
                  <li key={i.id}>
                    <span className="item-main">
                      <span className="item-label">{i.label}</span>
                      <span className="item-cat">{i.category}</span>
                    </span>
                    <span className={i.amount < 0 ? 'amount pos' : 'amount'}>{formatMoney(i.amount)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted">No itemized costs this month.</p>
          )}
        </section>
      </div>
    </>
  );
}
