export type CategoryId = 'eat' | 'move' | 'invest' | 'mandatory' | 'incurred' | 'others';

export interface Category {
  id: CategoryId;
  label: string;
  hint: string;
  color: string;
}

export interface Expense {
  id: string;
  /** Local date, YYYY-MM-DD */
  date: string;
  amount: number;
  category: CategoryId;
  note: string;
}

export interface MonthCursor {
  year: number;
  /** 0-based month index */
  month: number;
}

/** One-off income outside the monthly salary (freelance, bonus, interest, gifts...). */
export interface OtherIncome {
  id: string;
  /** Local date, YYYY-MM-DD */
  date: string;
  amount: number;
  note: string;
}

/** Monthly salary keyed by month, YYYY-MM */
export type MainIncomeByMonth = Record<string, number>;

/** Yearly invest goal in VND, keyed by year (e.g. 2027). */
export type InvestGoalByYear = Record<number, number>;

/** Derived monthly totals used by summaries. */
export interface MonthlyIncome {
  main: number;
  other: number;
}

/** Keyed by month, YYYY-MM */
export type IncomeByMonth = Record<string, MonthlyIncome>;
