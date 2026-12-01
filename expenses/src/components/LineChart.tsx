import { useState } from 'react';
import { formatMoney, formatMoneyShort, formatMonth } from '../lib/format';
import '../styles/charts.css';

export interface LinePoint {
  /** YYYY-MM */
  x: string;
  series: Record<string, number | null>;
}
export interface LineSeries {
  key: string;
  label: string;
  color: string;
}

interface Props {
  points: LinePoint[];
  series: LineSeries[];
  /** Shade between two series: green where the first is above, red where it is below. */
  fillBetween?: [string, string];
  label: string;
}

const H = 100; // viewBox height; the plot stretches to its box
const COL = 10; // viewBox width per point

/** Lines over months. Tapping a column reads out that month; the last month is read out by default. */
export function LineChart({ points, series, fillBetween, label }: Props) {
  const [sel, setSel] = useState<number | null>(null);
  const values = points.flatMap((p) => series.map((s) => p.series[s.key])).filter((v): v is number => v !== null);
  const lo = Math.min(0, ...values);
  const hi = Math.max(1, ...values) * 1.05;
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const x = (i: number) => i * COL + COL / 2;
  const width = Math.max(1, points.length) * COL;
  const i = sel ?? points.length - 1;
  const cur = points[i];

  const line = (key: string) =>
    points
      .map((p, idx) => (p.series[key] === null ? null : `${x(idx)},${y(p.series[key])}`))
      .filter(Boolean)
      .join(' ');

  const fills =
    fillBetween &&
    points.slice(1).map((p, k) => {
      const prev = points[k];
      const [a, b] = fillBetween;
      const a0 = prev.series[a], a1 = p.series[a], b0 = prev.series[b], b1 = p.series[b];
      if (a0 === null || a1 === null || b0 === null || b1 === null) return null;
      const gain = a0 + a1 >= b0 + b1;
      return (
        <polygon
          key={p.x}
          className={gain ? 'fill-gain' : 'fill-loss'}
          points={`${x(k)},${y(a0)} ${x(k + 1)},${y(a1)} ${x(k + 1)},${y(b1)} ${x(k)},${y(b0)}`}
        />
      );
    });

  const every = Math.max(1, Math.ceil(points.length / 6));
  return (
    <div className="lc">
      <div className="readout" data-testid="readout" aria-live="polite">
        {cur ? (
          <>
            <strong>{formatMonth(cur.x, 'short')}</strong>
            {series.map((s) =>
              cur.series[s.key] === null ? null : (
                <span key={s.key}>
                  <i className="swatch" style={{ background: s.color }} /> {s.label} {formatMoney(cur.series[s.key] as number)}
                </span>
              ),
            )}
          </>
        ) : (
          'No data yet'
        )}
      </div>
      <div className="lc-body" role="img" aria-label={label}>
        <div className="lc-y" aria-hidden="true">
          <span>{formatMoneyShort(hi / 1.05)}</span>
          <span>{formatMoneyShort((hi / 1.05 + lo) / 2)}</span>
          <span>{formatMoneyShort(lo)}</span>
        </div>
        <div className="lc-main">
          <svg className="lc-svg" viewBox={`0 0 ${width} ${H}`} preserveAspectRatio="none">
            {lo < 0 && <line className="zero" x1={0} x2={width} y1={y(0)} y2={y(0)} vectorEffect="non-scaling-stroke" />}
            {fills}
            {series.map((s) => (
              <polyline key={s.key} points={line(s.key)} fill="none" stroke={s.color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
            ))}
            {cur && <line className="sel" x1={x(i)} x2={x(i)} y1={0} y2={H} vectorEffect="non-scaling-stroke" />}
            {points.map((p, idx) => (
              <rect key={p.x} className="hit" x={idx * COL} y={0} width={COL} height={H} onClick={() => setSel(idx)} />
            ))}
          </svg>
          <div className="lc-x" aria-hidden="true">
            {points.map((p, idx) => (
              <span key={p.x}>{idx % every === 0 || idx === points.length - 1 ? formatMonth(p.x, 'short') : ''}</span>
            ))}
          </div>
        </div>
      </div>
      <ul className="lc-legend" aria-label="Legend">
        {series.map((s) => (
          <li key={s.key}>
            <i className="swatch" style={{ background: s.color }} />
            <span>{s.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
