import { useState } from 'react';
import { formatMoney, formatMoneyShort, formatMonth } from '../lib/format';
import '../styles/charts.css';

interface Props {
  /** x is YYYY-MM, or a plain label such as a year. */
  bars: { x: string; value: number }[];
  label: string;
  /** Draw around a zero line, negative bars in the negative color. */
  signed?: boolean;
}

const H = 180;
const xLabel = (x: string) => (/^\d{4}-\d{2}$/.test(x) ? formatMonth(x, 'short') : x);

/** Vertical bars. Tapping a bar reads it out; the last bar is read out by default. */
export function BarChart({ bars, label, signed }: Props) {
  const [sel, setSel] = useState<number | null>(null);
  const pos = Math.max(0, ...bars.map((b) => b.value));
  const neg = signed ? Math.max(0, ...bars.map((b) => -b.value)) : 0;
  const span = pos + neg || 1;
  const zeroFromTop = (pos / span) * H;
  const i = sel ?? bars.length - 1;
  const cur = bars[i];
  const every = Math.max(1, Math.ceil(bars.length / 6));

  return (
    <div className="bc">
      <div className="readout" data-testid="readout" aria-live="polite">
        {cur ? (
          <>
            <strong>{xLabel(cur.x)}</strong> <span>{formatMoney(cur.value)}</span>
          </>
        ) : (
          'No data yet'
        )}
      </div>
      <div className="bc-body" role="img" aria-label={label}>
        <div className="lc-y" aria-hidden="true" style={{ height: H }}>
          <span>{formatMoneyShort(pos)}</span>
          {signed && neg > 0 && <span>0</span>}
          <span>{formatMoneyShort(-neg)}</span>
        </div>
        <div className="lc-main">
          <div className="bc-plot" style={{ height: H }}>
            {signed && neg > 0 && <div className="bc-zero" style={{ top: zeroFromTop }} />}
            {bars.map((b, idx) => {
              const h = Math.max(b.value === 0 ? 0 : 2, (Math.abs(b.value) / span) * H);
              const top = b.value >= 0 ? zeroFromTop - h : zeroFromTop;
              return (
                <button
                  type="button"
                  key={b.x}
                  className={idx === i ? 'bc-col selected' : 'bc-col'}
                  aria-label={`${xLabel(b.x)} ${formatMoney(b.value)}`}
                  onClick={() => setSel(idx)}
                >
                  <span className={b.value < 0 ? 'bar neg' : 'bar'} style={{ top, height: h }} />
                </button>
              );
            })}
          </div>
          <div className="lc-x" aria-hidden="true">
            {bars.map((b, idx) => (
              <span key={b.x}>{idx % every === 0 || idx === bars.length - 1 ? xLabel(b.x) : ''}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
