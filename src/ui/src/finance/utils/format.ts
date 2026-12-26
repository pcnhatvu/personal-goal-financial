import type { CategoryId, Expense } from '../types';

export { formatDayHeading, parseISODate, toISODate } from '../../utils/dates';

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const vnd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const monthTitle = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

export const formatVnd = (amount: number): string => vnd.format(amount);
export const formatCompact = (amount: number): string => compact.format(amount);
export const formatMonth = (year: number, month: number): string => monthTitle.format(new Date(year, month, 1));

export const daysInMonth = (year: number, month: number): number => new Date(year, month + 1, 0).getDate();

export const monthPrefix = (year: number, month: number): string =>
  `${year}-${String(month + 1).padStart(2, '0')}`;

export const inMonth = (expenses: Expense[], year: number, month: number): Expense[] => {
  const prefix = monthPrefix(year, month);
  return expenses.filter((e) => e.date.startsWith(prefix));
};

export const sumAmounts = (items: { amount: number }[]): number => items.reduce((acc, e) => acc + e.amount, 0);

/** Digits only: "1,250,000 ₫" -> 1250000. Empty input -> 0. */
export const parseAmount = (raw: string): number => Number(raw.replace(/[^\d]/g, '')) || 0;

/** Re-formats what the user typed with thousands separators, keeping an empty field empty. */
export const formatAmountInput = (raw: string): string =>
  /\d/.test(raw) ? parseAmount(raw).toLocaleString('en-US') : '';

export function totalsByCategory(expenses: Expense[]): Record<CategoryId, number> {
  const totals: Record<CategoryId, number> = { eat: 0, move: 0, invest: 0, mandatory: 0, incurred: 0, others: 0 };
  for (const e of expenses) totals[e.category] += e.amount;
  return totals;
}

/** Round a chart maximum up to 1, 2 or 5 × 10^n so gridlines land on readable values. */
export function niceCeil(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => value <= s * magnitude) ?? 10;
  return step * magnitude;
}
