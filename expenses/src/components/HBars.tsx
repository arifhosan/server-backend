import { Link } from 'react-router';
import { formatMoney } from '../lib/format';
import '../styles/charts.css';

const PALETTE = ['#5b9bff', '#4ade80', '#f5b544', '#f472b6', '#a78bfa', '#2dd4bf', '#fb923c', '#facc15', '#60a5fa', '#e879f9', '#34d399', '#f87171'];

/** Stable color per category name. */
export function categoryColor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export interface HBarRow {
  key: string;
  label: string;
  value: number;
  sub?: string;
  to?: string;
}

/** One row per entry: name and amount on top, a bar scaled to the largest entry below. */
export function HBars({ rows, label }: { rows: HBarRow[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return (
    <ul className="hbars" aria-label={label}>
      {rows.map((r) => {
        const body = (
          <>
            <span className="hb-top">
              <span className="hb-label">{r.label}</span>
              <span className="hb-value">{formatMoney(r.value)}</span>
            </span>
            {r.sub && <span className="hb-sub">{r.sub}</span>}
            <span className="hb-track" aria-hidden="true">
              <span
                className={r.value < 0 ? 'hb-fill neg' : 'hb-fill'}
                style={{ width: `${(Math.abs(r.value) / max) * 100}%`, background: r.value < 0 ? undefined : categoryColor(r.key) }}
              />
            </span>
          </>
        );
        return <li key={r.key}>{r.to ? <Link to={r.to} className="hb-row">{body}</Link> : <div className="hb-row">{body}</div>}</li>;
      })}
    </ul>
  );
}
