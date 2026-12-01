import { HBars } from '../components/HBars';
import { PageState, ready } from '../components/PageState';
import { RangeControl, useRange } from '../components/RangeControl';
import { categoryTotals, inRange, type Month, type Range } from '../lib/derive';
import { formatMonth, formatPercent } from '../lib/format';
import { useMonths } from '../lib/useMonths';
import '../styles/pages.css';

export function CategoriesPage() {
  const state = useMonths();
  const [range, setRange] = useRange();
  return (
    <>
      <div className="page-head">
        <h1>Categories</h1>
        {ready(state) && <RangeControl value={range} onChange={setRange} />}
      </div>
      {ready(state) ? <Body months={state.data} range={range} /> : <PageState {...state} />}
    </>
  );
}

function Body({ months, range }: { months: Month[]; range: Range }) {
  const shown = inRange(months, range);
  const totals = categoryTotals(shown);
  const span = `${formatMonth(shown[0].ym, 'short')} to ${formatMonth(shown[shown.length - 1].ym, 'short')}`;
  return (
    <section className="card" aria-label="Categories">
      <h2>Itemized costs by category</h2>
      <p className="muted small">{span}. Refunds count against their category.</p>
      {totals.length ? (
        <HBars
          label={`Itemized costs by category, ${span}`}
          rows={totals.map((c) => ({
            key: c.category,
            label: c.category,
            value: c.total,
            sub: `${c.count} item${c.count === 1 ? '' : 's'} · ${formatPercent(c.share)}`,
            to: `/categories/${encodeURIComponent(c.category)}`,
          }))}
        />
      ) : (
        <p className="muted">No itemized costs in this range.</p>
      )}
    </section>
  );
}
