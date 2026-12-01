import { BarChart } from '../components/BarChart';
import { LineChart } from '../components/LineChart';
import { PageState, ready } from '../components/PageState';
import { RangeControl, useRange } from '../components/RangeControl';
import { basicCost, inRange, rollingAverage, saved, yearTotals, type Month, type Range } from '../lib/derive';
import { formatMoney, formatPercent } from '../lib/format';
import { useMonths } from '../lib/useMonths';
import { tone } from './HomePage';
import '../styles/pages.css';
import '../styles/trends.css';

const BASIC_SERIES = [
  { key: 'basic', label: 'Basic cost', color: '#8ab6ff' },
  { key: 'avg12', label: '12-month average', color: '#f5b544' },
];

export function TrendsPage() {
  const state = useMonths();
  const [range, setRange] = useRange();
  return (
    <>
      <div className="page-head">
        <h1>Trends</h1>
        {ready(state) && <RangeControl value={range} onChange={setRange} />}
      </div>
      {ready(state) ? <Body months={state.data} range={range} /> : <PageState {...state} />}
    </>
  );
}

function Body({ months, range }: { months: Month[]; range: Range }) {
  const shown = inRange(months, range);
  // The average uses the months before the range too, so it starts on the first shown month when history allows.
  const allAvg = rollingAverage(months.map(basicCost), 12);
  const offset = months.length - shown.length;
  const years = yearTotals(shown);

  return (
    <div className="page">
      <section className="card" aria-label="Basic living cost chart">
        <h2>Basic living cost</h2>
        <p className="muted small">Total spending minus the itemized costs.</p>
        <LineChart
          label="Basic living cost per month with its 12-month average"
          series={BASIC_SERIES}
          points={shown.map((m, i) => ({ x: m.ym, series: { basic: basicCost(m), avg12: allAvg[offset + i] } }))}
        />
      </section>

      <section className="card" aria-label="Saved per month chart">
        <h2>Saved per month</h2>
        <BarChart label="Saved per month" bars={shown.map((m) => ({ x: m.ym, value: saved(m) }))} signed />
      </section>

      <section className="card" aria-label="Per year table">
        <h2>Per year</h2>
        <table className="year-table" aria-label="Per year">
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col">Income</th>
              <th scope="col">Spent</th>
              <th scope="col">Saved</th>
              <th scope="col">Rate</th>
              <th scope="col" className="col-itemized">
                Itemized
              </th>
            </tr>
          </thead>
          <tbody>
            {[...years].reverse().map((y) => (
              <tr key={y.year}>
                <th scope="row">{y.year}</th>
                <td>{formatMoney(y.income)}</td>
                <td>{formatMoney(y.spent)}</td>
                <td className={tone(y.saved)}>{formatMoney(y.saved)}</td>
                <td>{formatPercent(y.rate)}</td>
                <td className="col-itemized">{formatMoney(y.itemized)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
