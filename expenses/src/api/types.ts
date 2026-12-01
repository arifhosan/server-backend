export interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  timezone: string;
}

/** Money is a 2-decimal string on the wire; lib/derive.ts parses it once. */
export interface ItemOut {
  id: number;
  label: string;
  category: string;
  amount: string;
}

export interface MonthOut {
  /** YYYY-MM */
  month: string;
  income: string;
  totalSpending: string;
  note: string | null;
  items: ItemOut[];
}

export interface CategoryOut {
  category: string;
  count: number;
}

export interface PutMonthBody {
  income: number;
  totalSpending: number;
  note: string | null;
  items: { label: string; category: string; amount: number }[];
}
