import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { App } from './App';
import { AuthProvider } from './auth/AuthContext';

const ME = { id: 1, email: 'a@b.co', firstName: 'A', lastName: 'B', timezone: 'Europe/Berlin' };
const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });

function mockBackend(signedIn: boolean) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/auth/me') return signedIn ? reply(200, ME) : reply(401, { message: 'Unauthorized' });
      if (url === '/api/expenses/months') return reply(200, []);
      if (url === '/api/expenses/categories') return reply(200, []);
      return reply(404);
    }),
  );
}

const Probe = () => {
  const { pathname, search } = useLocation();
  return <span data-testid="loc">{pathname + search}</span>;
};
const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
        <Probe />
      </AuthProvider>
    </MemoryRouter>,
  );

afterEach(() => vi.unstubAllGlobals());

describe('App', () => {
  it('sends a signed-out visitor to /login with next', async () => {
    mockBackend(false);
    renderAt('/months');
    await screen.findByRole('form', { name: 'Sign in' });
    expect(screen.getByTestId('loc').textContent).toBe('/login?next=%2Fmonths');
  });

  it('shows five tabs and an Add link when signed in', async () => {
    mockBackend(true);
    renderAt('/');
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Home',
      'Months',
      'Categories',
      'Trends',
      'Big costs',
    ]);
    const tabs = screen.getByRole('navigation', { name: 'Tabs' });
    expect(within(tabs).getAllByRole('link')).toHaveLength(5);
    expect(screen.getByRole('link', { name: 'Add' }).getAttribute('href')).toBe('/add');
  });
});
