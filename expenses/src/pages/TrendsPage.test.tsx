import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { month, renderRoute, serveMonths } from '../test/serve';
import { BigCostsPage } from './BigCostsPage';
import { TrendsPage } from './TrendsPage';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const DATA = [
  month('2026-11', '3425.86', '4113.34', [['Flight BD', 'Travel', '1200.00'], ['Hotel', 'Travel', '600.00']]),
  month('2026-10', '3235.46', '5412.00', [['Laptop', 'Electronics', '899.00'], ['Bangladesh visit', 'Family', '2000.00']]),
  month('2025-12', '3000.00', '2000.00'),
];

describe('TrendsPage', () => {
  it('draws basic cost with a 12-month average, saved bars and a year table', async () => {
    serveMonths(DATA);
    const { container } = renderRoute('/trends', '/trends', <TrendsPage />);
    const basic = await screen.findByRole('img', { name: /Basic living cost/ });
    expect(basic).toBeTruthy();
    expect(screen.getAllByTestId('readout')[0].textContent).toContain('Basic cost 2,313.34 €');
    expect(within(basic.closest('.lc') as HTMLElement).getByText('12-month average')).toBeTruthy(); // legend
    const saved = screen.getByRole('img', { name: /Saved per month/ });
    expect(saved.querySelectorAll('.bar.neg')).toHaveLength(2);
    const table = screen.getByRole('table', { name: 'Per year' });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Year', 'Income', 'Spent', 'Saved', 'Rate', 'Itemized']);
    expect(within(table).getAllByRole('row')).toHaveLength(3); // header + 2025 + 2026
    expect(container.querySelector('.col-itemized')).toBeTruthy();
  });

  it('shows the empty state without months', async () => {
    serveMonths([]);
    renderRoute('/trends', '/trends', <TrendsPage />);
    expect(await screen.findByRole('link', { name: 'Add your first month' })).toBeTruthy();
  });
});

describe('BigCostsPage', () => {
  const labels = () => within(screen.getByRole('list', { name: 'Big costs' })).queryAllByRole('listitem').map((li) => li.querySelector('.item-label')!.textContent);

  it('defaults to over 500 and hides BD and Bangladesh labels', async () => {
    serveMonths(DATA);
    renderRoute('/big', '/big', <BigCostsPage />);
    await screen.findByRole('list', { name: 'Big costs' });
    expect((screen.getByLabelText('Over') as HTMLInputElement).value).toBe('500');
    expect((screen.getByLabelText('Hide labels containing') as HTMLInputElement).value).toBe('BD, Bangladesh');
    expect(labels()).toEqual(['Laptop', 'Hotel']);
  });

  it('clearing the hide field shows them; a higher threshold hides smaller ones; both are remembered', async () => {
    serveMonths(DATA);
    renderRoute('/big', '/big', <BigCostsPage />);
    await screen.findByRole('list', { name: 'Big costs' });
    const user = userEvent.setup();
    await user.clear(screen.getByLabelText('Hide labels containing'));
    expect(labels()).toEqual(['Bangladesh visit', 'Flight BD', 'Laptop', 'Hotel']);
    const over = screen.getByLabelText('Over');
    await user.clear(over);
    await user.type(over, '1500');
    expect(labels()).toEqual(['Bangladesh visit']);
    expect(localStorage.getItem('expenses.bigThreshold')).toBe('1500');
    expect(localStorage.getItem('expenses.bigHide')).toBe('""');
  });

  it('an unreadable threshold falls back to 500', async () => {
    serveMonths(DATA);
    renderRoute('/big', '/big', <BigCostsPage />);
    await screen.findByRole('list', { name: 'Big costs' });
    const user = userEvent.setup();
    await user.clear(screen.getByLabelText('Over'));
    await user.type(screen.getByLabelText('Over'), 'abc');
    expect(labels()).toEqual(['Laptop', 'Hotel']);
  });
});
