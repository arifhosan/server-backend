import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MonthOut } from '../api/types';
import { month, renderRoute } from '../test/serve';
import { AddMonthPage } from './AddMonthPage';

interface Call {
  method: string;
  url: string;
  body?: unknown;
}

/** Backend with the given months and categories; records every call. */
function backend(opts: { months?: MonthOut[]; categories?: { category: string; count: number }[]; putStatus?: number; putDelay?: boolean; getStatus?: number } = {}) {
  const months = new Map((opts.months ?? []).map((m) => [m.month, m]));
  let categories = opts.categories ?? [{ category: 'Travel', count: 2 }, { category: 'Invest', count: 7 }, { category: 'Investment', count: 28 }];
  const calls: Call[] = [];
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => (release = r));
  const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, url, body });
      const ym = url.match(/^\/api\/expenses\/months\/(\d{4}-\d{2})$/)?.[1];
      if (method === 'GET' && url === '/api/expenses/categories') return reply(200, categories);
      if (method === 'GET' && ym && opts.getStatus) return reply(opts.getStatus, { message: 'Internal server error' });
      if (method === 'GET' && ym) return months.has(ym) ? reply(200, months.get(ym)) : reply(404, { message: `No data for ${ym}` });
      if (method === 'PUT' && ym) {
        if (opts.putDelay) await gate;
        if (opts.putStatus && opts.putStatus !== 200) return reply(opts.putStatus, { message: ['income must not be greater than 1000000'] });
        return reply(200, { ...body, month: ym });
      }
      if (method === 'DELETE' && ym) return reply(204);
      if (method === 'POST' && url === '/api/expenses/categories/rename') {
        categories = categories.filter((c) => c.category !== body.from);
        return reply(200, { moved: 7 });
      }
      return reply(404);
    }),
  );
  return { calls, release };
}

const open = (path: string) => renderRoute(path, '/add', <AddMonthPage />);
const loc = () => screen.getByTestId('loc').textContent;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const OCT = month('2026-10', '3235.46', '5412.00', [['Laptop', 'Electronics', '899.00'], ['Refund', 'Refunds', '-40.00']], 'new laptop');

describe('AddMonthPage', () => {
  it('opens the current month and shows an empty form when it has no data', async () => {
    backend();
    open('/add');
    expect(await screen.findByRole('heading', { name: 'December 2026' })).toBeTruthy();
    expect((screen.getByLabelText('Income') as HTMLInputElement).value).toBe('');
    expect(screen.queryByRole('button', { name: 'Delete month' })).toBeNull();
  });

  it('loads an existing month into the form', async () => {
    backend({ months: [OCT] });
    open('/add?month=2026-10');
    await waitFor(() => expect((screen.getByLabelText('Income') as HTMLInputElement).value).toBe('3235.46'));
    expect((screen.getByLabelText('Total spending') as HTMLInputElement).value).toBe('5412.00');
    expect((screen.getByLabelText('Label 1') as HTMLInputElement).value).toBe('Laptop');
    expect((screen.getByLabelText('Amount 2') as HTMLInputElement).value).toBe('-40.00');
    expect((screen.getByLabelText('Category 2') as HTMLSelectElement).value).toBe('Refunds');
    expect((screen.getByLabelText('Note') as HTMLInputElement).value).toBe('new laptop');
    expect(screen.getByRole('button', { name: 'Delete month' })).toBeTruthy();
  });

  it('saves with comma decimals and a refund, then opens the month', async () => {
    const { calls } = backend();
    open('/add');
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'December 2026' });
    await user.type(screen.getByLabelText('Income'), '3.425,86');
    await user.type(screen.getByLabelText('Total spending'), '4113,34');
    await user.click(screen.getByRole('button', { name: 'Add cost' }));
    await user.type(screen.getByLabelText('Label 1'), 'Flight');
    await user.selectOptions(screen.getByLabelText('Category 1'), 'Travel');
    await user.type(screen.getByLabelText('Amount 1'), '-40');
    await user.click(screen.getByRole('button', { name: 'Save month' }));
    await waitFor(() => expect(loc()).toBe('/months/2026-12'));
    const puts = calls.filter((c) => c.method === 'PUT');
    expect(puts).toEqual([
      {
        method: 'PUT',
        url: '/api/expenses/months/2026-12',
        body: { income: 3425.86, totalSpending: 4113.34, note: null, items: [{ label: 'Flight', category: 'Travel', amount: -40 }] },
      },
    ]);
  });

  it('sends one request when Save is clicked twice', async () => {
    const { calls, release } = backend({ putDelay: true });
    open('/add');
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'December 2026' });
    await user.type(screen.getByLabelText('Income'), '1');
    await user.type(screen.getByLabelText('Total spending'), '1');
    const save = screen.getByRole('button', { name: 'Save month' });
    await user.click(save);
    await user.click(save);
    release();
    await waitFor(() => expect(loc()).toBe('/months/2026-12'));
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(1);
  });

  it('rejects an unreadable or zero amount without sending', async () => {
    const { calls } = backend();
    open('/add');
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'December 2026' });
    await user.type(screen.getByLabelText('Income'), '1');
    await user.type(screen.getByLabelText('Total spending'), '1');
    await user.click(screen.getByRole('button', { name: 'Add cost' }));
    await user.type(screen.getByLabelText('Label 1'), 'X');
    await user.selectOptions(screen.getByLabelText('Category 1'), 'Travel');
    await user.type(screen.getByLabelText('Amount 1'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Save month' }));
    expect(screen.getByLabelText('Amount 1').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Enter an amount, like 12,50 or -40')).toBeTruthy();
    await user.clear(screen.getByLabelText('Amount 1'));
    await user.type(screen.getByLabelText('Amount 1'), '0');
    await user.click(screen.getByRole('button', { name: 'Save month' }));
    expect(screen.getByText('An amount cannot be 0')).toBeTruthy();
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
  });

  it('shows saved, basic cost and a warning when itemized is above spending', async () => {
    backend();
    open('/add');
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'December 2026' });
    await user.type(screen.getByLabelText('Income'), '1000');
    await user.type(screen.getByLabelText('Total spending'), '100');
    await user.click(screen.getByRole('button', { name: 'Add cost' }));
    await user.type(screen.getByLabelText('Amount 1'), '150');
    const summary = screen.getByTestId('summary').textContent!;
    expect(summary).toContain('900.00 €');
    expect(summary).toContain('-50.00 €');
    expect(screen.getByText('Itemized costs are more than total spending')).toBeTruthy();
  });

  it('asks before leaving a changed month with the arrows', async () => {
    backend();
    open('/add');
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'December 2026' });
    await user.type(screen.getByLabelText('Income'), '1');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(confirm).toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'December 2026' })).toBeTruthy();
    confirm.mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(await screen.findByRole('heading', { name: 'November 2026' })).toBeTruthy();
    expect(loc()).toBe('/add?month=2026-11');
  });

  it('cannot go further than next month', async () => {
    backend();
    open('/add?month=2027-01');
    await screen.findByRole('heading', { name: 'January 2027' });
    expect((screen.getByRole('button', { name: 'Next month' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('deletes after confirming and goes to the months list', async () => {
    const { calls } = backend({ months: [OCT] });
    open('/add?month=2026-10');
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(await screen.findByRole('button', { name: 'Delete month' }));
    await waitFor(() => expect(loc()).toBe('/months'));
    expect(calls.some((c) => c.method === 'DELETE' && c.url === '/api/expenses/months/2026-10')).toBe(true);
  });

  it('shows the server message when saving fails', async () => {
    backend({ putStatus: 400 });
    open('/add');
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'December 2026' });
    await user.type(screen.getByLabelText('Income'), '1');
    await user.type(screen.getByLabelText('Total spending'), '1');
    await user.click(screen.getByRole('button', { name: 'Save month' }));
    expect((await screen.findByRole('alert')).textContent).toContain('income must not be greater than 1000000');
  });

  it('renames a category into an existing one after a merge warning', async () => {
    const { calls } = backend();
    open('/add');
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'December 2026' });
    await user.click(screen.getByRole('button', { name: 'Manage categories' }));
    await user.selectOptions(screen.getByLabelText('Category to rename'), 'Invest');
    await user.type(screen.getByLabelText('New name'), 'Investment');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Rename' }));
    expect(confirm.mock.calls[0][0]).toContain('merge');
    expect(confirm.mock.calls[0][0]).toContain('7 items');
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST')).toEqual({
        method: 'POST',
        url: '/api/expenses/categories/rename',
        body: { from: 'Invest', to: 'Investment' },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('option', { name: 'Invest' })).toBeNull());
  });

  it('a new category can be typed in', async () => {
    const { calls } = backend();
    open('/add');
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'December 2026' });
    await user.type(screen.getByLabelText('Income'), '1');
    await user.type(screen.getByLabelText('Total spending'), '1');
    await user.click(screen.getByRole('button', { name: 'Add cost' }));
    await user.type(screen.getByLabelText('Label 1'), 'Course');
    await user.selectOptions(screen.getByLabelText('Category 1'), 'New category…');
    await user.type(screen.getByLabelText('Category 1'), 'Education');
    await user.type(screen.getByLabelText('Amount 1'), '20');
    await user.click(screen.getByRole('button', { name: 'Save month' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    expect((calls.find((c) => c.method === 'PUT')!.body as { items: { category: string }[] }).items[0].category).toBe('Education');
  });

  it('a month that fails to load shows an error with retry, never an empty form that could overwrite it', async () => {
    backend({ months: [OCT], getStatus: 500 });
    open('/add?month=2026-10');
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save month' })).toBeNull();
    expect(screen.queryByLabelText('Income')).toBeNull();
  });

  it('warns before the tab is closed or reloaded with unsaved changes', async () => {
    backend();
    open('/add');
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'December 2026' });
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    await user.type(screen.getByLabelText('Income'), '1');
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });

  it('a rename also renames that category in the rows being edited', async () => {
    const { calls } = backend({ months: [month('2026-10', '1', '1', [['ETF', 'Invest', '100.00']])] });
    open('/add?month=2026-10');
    const user = userEvent.setup();
    await waitFor(() => expect((screen.getByLabelText('Category 1') as HTMLSelectElement).value).toBe('Invest'));
    await user.click(screen.getByRole('button', { name: 'Manage categories' }));
    await user.selectOptions(screen.getByLabelText('Category to rename'), 'Invest');
    await user.type(screen.getByLabelText('New name'), 'Investment');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Rename' }));
    await waitFor(() => expect((screen.getByLabelText('Category 1') as HTMLSelectElement).value).toBe('Investment'));
    await user.click(screen.getByRole('button', { name: 'Save month' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    expect((calls.find((c) => c.method === 'PUT')!.body as { items: { category: string }[] }).items[0].category).toBe('Investment');
  });
});
