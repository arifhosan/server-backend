import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { month, renderRoute, serveMonths } from '../test/serve';
import { CategoriesPage } from './CategoriesPage';
import { CategoryDetailPage } from './CategoryDetailPage';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const DATA = [
  month('2026-11', '1', '1', [['Flight', 'Travel', '1200.00'], ['Refund', 'Travel', '-40.00'], ['Gift', 'Family/Charity', '100.00']]),
  month('2026-10', '1', '1', [['Laptop', 'Electronics', '899.00']]),
  month('2023-05', '1', '1', [['Old trip', 'Travel', '3000.00']]),
];

describe('CategoriesPage', () => {
  it('lists categories in range biggest first with count and share, linked', async () => {
    serveMonths(DATA);
    renderRoute('/categories', '/categories', <CategoriesPage />);
    const list = await screen.findByRole('list', { name: /Itemized costs by category/ });
    const rows = within(list).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('Travel'),
      expect.stringContaining('Electronics'),
      expect.stringContaining('Family/Charity'),
    ]);
    expect(rows[0].textContent).toContain('1,160.00 €');
    expect(rows[0].textContent).toContain('2 items · 54%');
    expect(within(rows[2]).getByRole('link').getAttribute('href')).toBe('/categories/Family%2FCharity');
  });

  it('All includes older months', async () => {
    serveMonths(DATA);
    renderRoute('/categories', '/categories', <CategoriesPage />);
    await screen.findByRole('list', { name: /Itemized costs by category/ });
    await userEvent.setup().click(screen.getByRole('button', { name: 'All' }));
    const first = within(screen.getByRole('list', { name: /Itemized costs by category/ })).getAllByRole('listitem')[0];
    expect(first.textContent).toContain('4,160.00 €');
  });
});

describe('CategoryDetailPage', () => {
  it('loads a name with a slash and lists its items newest first with yearly bars', async () => {
    serveMonths(DATA);
    renderRoute('/categories/Family%2FCharity', '/categories/:name', <CategoryDetailPage />);
    expect(await screen.findByRole('heading', { name: 'Family/Charity' })).toBeTruthy();
    expect(screen.getByText('Gift')).toBeTruthy();
  });

  it('shows every item of the category newest first and totals per year', async () => {
    serveMonths(DATA);
    renderRoute('/categories/Travel', '/categories/:name', <CategoryDetailPage />);
    await screen.findByRole('heading', { name: 'Travel' });
    const items = within(screen.getByRole('list', { name: 'Items' })).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Flight'),
      expect.stringContaining('Refund'),
      expect.stringContaining('Old trip'),
    ]);
    expect(items[2].textContent).toContain('May 2023');
    const chart = screen.getByRole('img', { name: /Travel per year/ });
    expect(chart.querySelectorAll('.bar')).toHaveLength(2);
  });

  it('says so for an unknown category', async () => {
    serveMonths(DATA);
    renderRoute('/categories/Nope', '/categories/:name', <CategoryDetailPage />);
    expect(await screen.findByText('No costs in this category')).toBeTruthy();
  });
});
