import { useMemo } from 'react';
import type { ApiError } from '../api/client';
import type { MonthOut } from '../api/types';
import { toMonths, type Month } from './derive';
import { useApi } from './useApi';

/** The signed-in user's whole history, parsed and oldest first. One call; every view derives from it. */
export function useMonths(): { data: Month[] | undefined; error: ApiError | undefined; loading: boolean; reload: () => void } {
  const { data, error, loading, reload } = useApi<MonthOut[]>('/expenses/months');
  const months = useMemo(() => (data ? toMonths(data) : undefined), [data]);
  return { data: months, error, loading, reload };
}
