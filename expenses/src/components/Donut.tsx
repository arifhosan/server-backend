import { formatMoney } from '../lib/format';
import { categoryColor } from './HBars';
import '../styles/charts.css';

const R = 15.9155; // circumference 100, so dash lengths are percentages

/** Share of each positive slice; refunds and zeros are left out. */
export function Donut({ slices, label }: { slices: { key: string; value: number }[]; label: string }) {
  const shown = slices.filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
  const total = shown.reduce((s, x) => s + x.value, 0);
  const pcts = shown.map((s) => (s.value / total) * 100);
  const offsets = pcts.map((_, i) => pcts.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <div className="donut">
      <svg viewBox="0 0 42 42" role="img" aria-label={label} className="donut-svg">
        <circle cx="21" cy="21" r={R} className="donut-track" />
        {shown.map((s, i) => (
            <circle
              key={s.key}
              className="slice"
              cx="21"
              cy="21"
              r={R}
              stroke={categoryColor(s.key)}
              strokeDasharray={`${pcts[i]} ${100 - pcts[i]}`}
              strokeDashoffset={25 - offsets[i]}
            />
        ))}
      </svg>
      <ul className="legend">
        {shown.map((s) => (
          <li key={s.key}>
            <i className="swatch" style={{ background: categoryColor(s.key) }} />
            <span className="legend-label">{s.key}</span>
            <span className="legend-value">{formatMoney(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
