/** Money travels as a 2-decimal string, as MySQL DECIMAL comes back. */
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

export interface PutMonthInput {
  income: number;
  totalSpending: number;
  note?: string | null;
  items: { label: string; category: string; amount: number }[];
}
