import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import type { MonthOut } from '../api/types';

/** Test month in the API shape. Items: [label, category, amount]. */
export const month = (m: string, income: string, spent: string, items: [string, string, string][] = [], note: string | null = null): MonthOut => ({
  month: m,
  income,
  totalSpending: spent,
  note,
  items: items.map(([label, category, amount], i) => ({ id: i + 1, label, category, amount })),
});

/** Serves GET /api/expenses/months with `months`; everything else 404. */
export function serveMonths(months: MonthOut[]) {
  const fn = vi.fn(async (url: string) =>
    url === '/api/expenses/months' ? new Response(JSON.stringify(months), { status: 200 }) : new Response(null, { status: 404 }),
  );
  vi.stubGlobal('fetch', fn);
  return fn;
}

const Probe = () => {
  const { pathname, search } = useLocation();
  return <span data-testid="loc">{pathname + search}</span>;
};

/** Renders `element` at `path` matched by `pattern`, plus a location probe. */
export function renderRoute(path: string, pattern: string, element: ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={pattern} element={element} />
        <Route path="*" element={null} />
      </Routes>
      <Probe />
    </MemoryRouter>,
  );
}
