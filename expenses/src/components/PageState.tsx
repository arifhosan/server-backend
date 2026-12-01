import { Link } from 'react-router';
import type { ApiError } from '../api/client';
import type { Month } from '../lib/derive';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { Spinner } from './Spinner';

/** Loading, error and no-data states shared by every tab. Renders nothing when there is data. */
export function PageState({ data, error, reload }: { data: Month[] | undefined; error: ApiError | undefined; reload: () => void }) {
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  if (!data.length)
    return (
      <EmptyState title="No months yet">
        <Link to="/add" className="primary-link">
          Add your first month
        </Link>
      </EmptyState>
    );
  return null;
}

/** True when a page has months to show. */
export const ready = (s: { data: Month[] | undefined; error: ApiError | undefined }): s is { data: Month[]; error: undefined } =>
  !s.error && !!s.data && s.data.length > 0;
