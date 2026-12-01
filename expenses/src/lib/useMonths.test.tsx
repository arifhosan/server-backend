import { renderHook, waitFor } from '@testing-library/react';
import { useMonths } from './useMonths';

afterEach(() => vi.unstubAllGlobals());

it('loads all months and returns them parsed, oldest first', async () => {
  const body = [
    { month: '2026-11', income: '1.00', totalSpending: '2.00', note: null, items: [] },
    { month: '2026-10', income: '3.00', totalSpending: '1.00', note: null, items: [] },
  ];
  const fetch = vi.fn<(url: string) => Promise<Response>>(async () => new Response(JSON.stringify(body), { status: 200 }));
  vi.stubGlobal('fetch', fetch);
  const { result } = renderHook(() => useMonths());
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(fetch.mock.calls[0][0]).toBe('/api/expenses/months');
  expect(result.current.data!.map((m) => [m.ym, m.income])).toEqual([
    ['2026-10', 3],
    ['2026-11', 1],
  ]);
});
