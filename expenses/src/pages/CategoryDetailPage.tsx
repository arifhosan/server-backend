import { Link, useParams } from 'react-router';
import { BarChart } from '../components/BarChart';
import { EmptyState } from '../components/EmptyState';
import { PageState, ready } from '../components/PageState';
import type { Month } from '../lib/derive';
import { formatMoney, formatMonth } from '../lib/format';
import { useMonths } from '../lib/useMonths';
import '../styles/pages.css';

export function CategoryDetailPage() {
  const { name = '' } = useParams();
  const state = useMonths();
  return (
    <>
      <div className="page-head">
        <h1>{name}</h1>
        <Link to="/categories" className="btn">
          All categories
        </Link>
      </div>
      {ready(state) ? <Body months={state.data} name={name} /> : <PageState {...state} />}
    </>
  );
}

function Body({ months, name }: { months: Month[]; name: string }) {
  const rows = [...months]
    .reverse()
    .flatMap((m) => m.items.filter((i) => i.category === name).map((item) => ({ ym: m.ym, item })));
  if (!rows.length) return <EmptyState title="No costs in this category" />;
  const byYear = new Map<string, number>();
  for (const r of [...rows].reverse()) byYear.set(r.ym.slice(0, 4), (byYear.get(r.ym.slice(0, 4)) ?? 0) + r.item.amount);
  const total = rows.reduce((s, r) => s + r.item.amount, 0);

  return (
    <div className="page">
      <section className="card" aria-label="Per year">
        <h2>
          {formatMoney(total)} <span className="muted small">in {rows.length} items</span>
        </h2>
        <BarChart label={`${name} per year`} bars={[...byYear].map(([x, value]) => ({ x, value }))} signed />
      </section>
      <section className="card" aria-label="Items in this category">
        <h2>Items</h2>
        <ul className="item-list" aria-label="Items">
          {rows.map(({ ym, item }) => (
            <li key={`${ym}-${item.id}`}>
              <span className="item-main">
                <span className="item-label">{item.label}</span>
                <Link to={`/months/${ym}`} className="item-sub">
                  {formatMonth(ym, 'long')}
                </Link>
              </span>
              <span className={item.amount < 0 ? 'amount pos' : 'amount'}>{formatMoney(item.amount)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
