import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { BarChart } from './BarChart';
import { categoryColor, HBars } from './HBars';
import { Donut } from './Donut';
import { LineChart } from './LineChart';

const SERIES = [
  { key: 'income', label: 'Income', color: '#4ade80' },
  { key: 'spent', label: 'Spent', color: '#fca5a5' },
];
const POINTS = [
  { x: '2026-09', series: { income: 3421.06, spent: 1759 } },
  { x: '2026-10', series: { income: 3235.46, spent: 5412 } },
  { x: '2026-11', series: { income: 3425.86, spent: 4113.34 } },
];

describe('LineChart', () => {
  it('has a label, one hit column per point, and reads out the last point', () => {
    const { container } = render(<LineChart points={POINTS} series={SERIES} fillBetween={['income', 'spent']} label="Income and spending" />);
    expect(screen.getByRole('img', { name: 'Income and spending' })).toBeTruthy();
    expect(container.querySelectorAll('.hit')).toHaveLength(3);
    expect(screen.getByTestId('readout').textContent).toContain('Nov 26');
    expect(screen.getByTestId('readout').textContent).toContain('4,113.34 €');
  });

  it('tapping a column reads out that point', () => {
    const { container } = render(<LineChart points={POINTS} series={SERIES} label="x" />);
    fireEvent.click(container.querySelectorAll('.hit')[0]);
    expect(screen.getByTestId('readout').textContent).toContain('Sep 26');
    expect(screen.getByTestId('readout').textContent).toContain('3,421.06 €');
  });

  it('shades the loss between the two lines', () => {
    const points = [{ x: '2026-08', series: { income: 3400, spent: 1000 } }, ...POINTS];
    const { container } = render(<LineChart points={points} series={SERIES} fillBetween={['income', 'spent']} label="x" />);
    expect(container.querySelector('.fill-loss')).toBeTruthy();
    expect(container.querySelector('.fill-gain')).toBeTruthy();
  });

  it('renders empty input without throwing', () => {
    render(<LineChart points={[]} series={SERIES} label="Empty" />);
    expect(screen.getByRole('img', { name: 'Empty' })).toBeTruthy();
  });
});

describe('BarChart', () => {
  it('one bar per value; signed bars below zero get the negative class', () => {
    const { container } = render(
      <BarChart bars={[{ x: '2026-10', value: -100 }, { x: '2026-11', value: 50 }]} label="Saved" signed />,
    );
    expect(screen.getByRole('img', { name: 'Saved' })).toBeTruthy();
    expect(container.querySelectorAll('.bar')).toHaveLength(2);
    expect(container.querySelectorAll('.bar.neg')).toHaveLength(1);
  });

  it('renders empty input without throwing', () => {
    render(<BarChart bars={[]} label="Empty" />);
    expect(screen.getByRole('img', { name: 'Empty' })).toBeTruthy();
  });
});

describe('HBars', () => {
  it('one row per item, linked when to is set', () => {
    render(
      <MemoryRouter>
        <HBars
          label="Categories"
          rows={[
            { key: 'Travel', label: 'Travel', value: 1160, sub: '2 items', to: '/categories/Travel' },
            { key: 'Gift', label: 'Gift', value: 700 },
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('link', { name: /Travel/ }).getAttribute('href')).toBe('/categories/Travel');
  });

  it('renders empty input without throwing', () => {
    render(<HBars label="Empty" rows={[]} />);
  });
});

describe('Donut', () => {
  it('skips negative and zero slices', () => {
    const { container } = render(
      <Donut label="Last month" slices={[{ key: 'Travel', value: 10 }, { key: 'Refunds', value: -5 }, { key: 'Zero', value: 0 }]} />,
    );
    expect(screen.getByRole('img', { name: 'Last month' })).toBeTruthy();
    expect(container.querySelectorAll('circle.slice')).toHaveLength(1);
  });

  it('renders empty input without throwing', () => {
    render(<Donut label="Empty" slices={[]} />);
  });
});

it('categoryColor is stable', () => {
  expect(categoryColor('Travel')).toBe(categoryColor('Travel'));
  expect(categoryColor('Travel')).toMatch(/^#[0-9a-f]{6}$/i);
});

it('axis labels are evenly spaced back from the newest month, so the last two never collide', () => {
  const points = Array.from({ length: 24 }, (_, i) => ({ x: `20${25 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`, series: { income: 1, spent: 1 } }));
  const { container } = render(<LineChart points={points} series={SERIES} label="x" />);
  const labelled = [...container.querySelectorAll('.lc-x > span')].map((s, i) => (s.textContent ? i : -1)).filter((i) => i >= 0);
  const gaps = labelled.slice(1).map((v, i) => v - labelled[i]);
  expect(labelled[labelled.length - 1]).toBe(23);
  expect(new Set(gaps).size).toBe(1);
});
