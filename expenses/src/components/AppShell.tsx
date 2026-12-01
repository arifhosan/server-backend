import type { ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { Logo } from './Logo';
import '../styles/shell.css';

const icon = (d: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    {d}
  </svg>
);

const NAV = [
  { to: '/', label: 'Home', tab: 'Home', icon: icon(<path d="M3 12l9-8 9 8M5 10v10h14V10" />) },
  {
    to: '/months',
    label: 'Months',
    tab: 'Months',
    icon: icon(
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </>,
    ),
  },
  {
    to: '/categories',
    label: 'Categories',
    tab: 'Categ.',
    icon: icon(
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 3v9l6.5 6" />
      </>,
    ),
  },
  { to: '/trends', label: 'Trends', tab: 'Trends', icon: icon(<path d="M3 17l6-6 4 4 8-8M15 7h6v6" />) },
  { to: '/big', label: 'Big costs', tab: 'Big', icon: icon(<path d="M6 20V10M12 20V4M18 20v-7" />) },
];

const cls = (base: string) => ({ isActive }: { isActive: boolean }) => (isActive ? `${base} active` : base);

export function AppShell() {
  const { logout } = useAuth();
  return (
    <div className="shell">
      <header className="shell-header">
        <div className="shell-header-inner">
          <Link to="/" className="brand">
            <Logo />
            Expenses
          </Link>
          <nav aria-label="Main" className="nav-top">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} className={cls('navlink')}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <Link to="/add" className="btn btn-add" aria-label="Add">
            {icon(<path d="M12 5v14M5 12h14" />)}
            <span className="btn-add-text">Add</span>
          </Link>
          <button type="button" className="btn" onClick={() => void logout()}>
            Sign out
          </button>
        </div>
      </header>
      <main className="shell-main">
        <Outlet />
      </main>
      <nav aria-label="Tabs" className="nav-bottom">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={cls('tab')} aria-label={n.label}>
            {n.icon}
            {n.tab}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
