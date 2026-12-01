import { Navigate, Route, Routes, useLocation } from 'react-router';
import { useAuth } from './auth/AuthContext';
import { AppShell } from './components/AppShell';
import { Spinner } from './components/Spinner';
import { AddMonthPage } from './pages/AddMonthPage';
import { BigCostsPage } from './pages/BigCostsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CategoryDetailPage } from './pages/CategoryDetailPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MonthDetailPage } from './pages/MonthDetailPage';
import { MonthsPage } from './pages/MonthsPage';
import { TrendsPage } from './pages/TrendsPage';

/** Signed-out visitors go to /login?next=<where they were headed>. */
function RequireAuth() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  if (user === undefined) return <Spinner />;
  if (user === null) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  return <AppShell />;
}

// Placeholder until the page's own task lands.
const Page = ({ title }: { title: string }) => <h1>{title}</h1>;

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route index element={<HomePage />} />
        <Route path="months" element={<MonthsPage />} />
        <Route path="months/:ym" element={<MonthDetailPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="categories/:name" element={<CategoryDetailPage />} />
        <Route path="trends" element={<TrendsPage />} />
        <Route path="big" element={<BigCostsPage />} />
        <Route path="add" element={<AddMonthPage />} />
        <Route path="*" element={<Page title="Not found" />} />
      </Route>
    </Routes>
  );
}
