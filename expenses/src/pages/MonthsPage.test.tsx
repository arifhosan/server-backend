import { screen, within } from '@testing-library/react';
import { month, renderRoute, serveMonths } from '../test/serve';
import { MonthDetailPage } from './MonthDetailPage';
import { MonthsPage } from './MonthsPage';

afterEach(() => vi.unstubAllGlobals());

const DATA = [
  month('2026-11', '3425.86', '4113.34', [['Flight', 'Travel', '1200.00']]),
  month('2026-10', '3235.46', '5412.00', [['Laptop', 'Electronics', '899.00'], ['Refund', 'Refunds', '-40.00']], 'new laptop'),
  month('2026-09', '3421.06', '1759.00'),
  month('2025-12', '3000.00', '2000.00'),
];

describe('MonthsPage', () => {
  it('groups by year, newest first, with year totals', async () => {
    serveMonths(DATA);
    renderRoute('/months', '/months', <MonthsPage />);
    const years = await screen.findAllByRole('region');
    expect(years.map((y) => y.getAttribute('aria-label'))).toEqual(['2026', '2025']);
    const head = within(years[0]).getByTestId('year-total');
    expect(head.textContent).toContain('10,082.38 €'); // income
    expect(head.textContent).toContain('11,284.34 €'); // spent
    expect(head.textContent).toContain('-1,201.96 €'); // saved
  });

  it('each row links to its month and shows spent and saved', async () => {
    serveMonths(DATA);
    renderRoute('/months', '/months', <MonthsPage />);
    const link = await screen.findByRole('link', { name: /November 2026/ });
    expect(link.getAttribute('href')).toBe('/months/2026-11');
    expect(link.textContent).toContain('4,113.34 €');
    const saved = within(link).getByText('-687.48 €');
    expect(saved.className).toContain('neg');
  });

  it('shows the empty state without months', async () => {
    serveMonths([]);
    renderRoute('/months', '/months', <MonthsPage />);
    expect(await screen.findByRole('link', { name: 'Add your first month' })).toBeTruthy();
  });
});

describe('MonthDetailPage', () => {
  const open = (ym: string) => renderRoute(`/months/${ym}`, '/months/:ym', <MonthDetailPage />);

  it('shows the four numbers, the items in entered order and the note', async () => {
    serveMonths(DATA);
    open('2026-10');
    expect(await screen.findByRole('heading', { name: 'October 2026' })).toBeTruthy();
    const nums = screen.getByTestId('month-numbers').textContent!;
    expect(nums).toContain('3,235.46 €'); // income
    expect(nums).toContain('5,412.00 €'); // spent
    expect(nums).toContain('-2,176.54 €'); // saved
    expect(nums).toContain('4,553.00 €'); // basic cost = 5412 - 859
    const items = within(screen.getByRole('list', { name: 'Itemized costs' })).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([expect.stringContaining('Laptop'), expect.stringContaining('Refund')]);
    expect(screen.getByText('new laptop')).toBeTruthy();
    expect(screen.getByRole('img', { name: /by category/ })).toBeTruthy();
  });

  it('links to previous, next and edit', async () => {
    serveMonths(DATA);
    open('2026-10');
    await screen.findByRole('heading', { name: 'October 2026' });
    expect(screen.getByRole('link', { name: /Previous/ }).getAttribute('href')).toBe('/months/2026-09');
    expect(screen.getByRole('link', { name: /Next/ }).getAttribute('href')).toBe('/months/2026-11');
    expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe('/add?month=2026-10');
  });

  it('has no previous at the oldest and no next at the newest month', async () => {
    serveMonths(DATA);
    open('2025-12');
    await screen.findByRole('heading', { name: 'December 2025' });
    expect(screen.queryByRole('link', { name: /Previous/ })).toBeNull();
    expect(screen.getByRole('link', { name: /Next/ }).getAttribute('href')).toBe('/months/2026-09');
  });

  it('says so for a month without data and offers to add it', async () => {
    serveMonths(DATA);
    open('2026-05');
    expect(await screen.findByText('No data for this month')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Add May 2026' }).getAttribute('href')).toBe('/add?month=2026-05');
  });
});
