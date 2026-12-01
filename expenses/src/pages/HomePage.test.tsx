import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { MonthOut } from '../api/types';
import { HomePage } from './HomePage';

const month = (m: string, income: string, spent: string, items: [string, string, string][] = []): MonthOut => ({
  month: m,
  income,
  totalSpending: spent,
  note: null,
  items: items.map(([label, category, amount], i) => ({ id: i + 1, label, category, amount })),
});

function serve(months: MonthOut[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/api/expenses/months' ? new Response(JSON.stringify(months), { status: 200 }) : new Response(null, { status: 404 }),
    ),
  );
}
const renderHome = () =>
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('HomePage', () => {
  const DATA = [
    month('2026-11', '3425.86', '4113.34', [['Hotel', 'Travel', '300.00'], ['Flight', 'Travel', '1200.00']]),
    month('2026-10', '3235.46', '5412.00'),
    month('2026-09', '3421.06', '1759.00'),
  ];

  it('shows the four numbers for the newest month', async () => {
    serve(DATA);
    renderHome();
    const card = (await screen.findByText('Last month saved')).closest('.stat') as HTMLElement;
    expect(card.textContent).toContain('-687.48 €');
    expect(screen.getByText('Savings rate').closest('.stat')!.textContent).toContain('-20%');
    expect(screen.getByText('Average saved').closest('.stat')!.textContent).toContain('-400.65 €');
    expect(screen.getByText('Saved this year').closest('.stat')!.textContent).toContain('-1,201.96 €');
  });

  it('lists last month items biggest first and links to the month', async () => {
    serve(DATA);
    renderHome();
    const card = await screen.findByRole('region', { name: 'November 2026' });
    expect(within(card).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringContaining('Flight'),
      expect.stringContaining('Hotel'),
    ]);
    expect(within(card).getByRole('link', { name: /Open month/ }).getAttribute('href')).toBe('/months/2026-11');
  });

  it('shows the income and spending chart', async () => {
    serve(DATA);
    renderHome();
    expect(await screen.findByRole('img', { name: /Income and spending/ })).toBeTruthy();
  });

  it('shows a dash for the rate when the newest month had no income', async () => {
    serve([month('2026-11', '0.00', '100.00')]);
    renderHome();
    await screen.findByText('Last month saved');
    expect(screen.getByText('Savings rate').closest('.stat')!.textContent).toContain('-');
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it('shows the empty state with an Add link for a new user', async () => {
    serve([]);
    renderHome();
    const link = await screen.findByRole('link', { name: 'Add your first month' });
    expect(link.getAttribute('href')).toBe('/add');
  });
});
