import type { CategoryId, Expense, OtherIncome } from '../finance/types';
import { apiRequest, jsonBody } from './api';

export interface FinanceYearRange {
  firstYear: number;
  currentYear: number;
  today: string;
}

export interface FinanceIncome {
  main: number;
  other: number;
  total: number;
}

export interface MonthSummary {
  month: string;
  isPartial: boolean;
  daysElapsed: number;
  income: FinanceIncome;
  spent: number;
  leftOver: number;
  invested: number;
  dailyAverage: number;
  comparison: {
    previousMonth: string;
    days: number;
    previousSpent: number;
    changePercent: number | null;
  };
  byCategory: { code: string; total: number }[];
  byDay: { date: string; total: number; byCategory: { code: string; total: number }[] }[];
}

export interface YearSummary {
  year: number;
  isPartial: boolean;
  income: FinanceIncome;
  spent: number;
  leftOver: number;
  invested: number;
  investGoal: { amount: number; percent: number; remaining: number; reached: boolean } | null;
  months: {
    month: string;
    isFuture: boolean;
    income: FinanceIncome;
    spent: number;
    leftOver: number;
    byCategory: { code: string; total: number }[];
  }[];
}

interface ApiExpense {
  id: number;
  spentOn: string;
  amount: number;
  categoryCode: string;
  note: string | null;
}

interface ApiOtherIncome {
  id: number;
  receivedOn: string;
  amount: number;
  note: string;
}

function toCategoryId(code: string): CategoryId {
  switch (code) {
    case 'eat':
    case 'move':
    case 'invest':
    case 'mandatory':
    case 'incurred':
    case 'others':
      return code;
    default:
      throw new Error(`Unknown expense category: ${code}`);
  }
}

const mapExpense = (item: ApiExpense): Expense => ({
  id: String(item.id),
  date: item.spentOn,
  amount: item.amount,
  category: toCategoryId(item.categoryCode),
  note: item.note ?? '',
});

const mapOtherIncome = (item: ApiOtherIncome): OtherIncome => ({
  id: String(item.id),
  date: item.receivedOn,
  amount: item.amount,
  note: item.note,
});

export const getFinanceYears = () => apiRequest<FinanceYearRange>('/years');
export const getFinanceMonth = (month: string) => apiRequest<MonthSummary>(`/summaries/months/${month}`);
export const getFinanceYear = (year: number) => apiRequest<YearSummary>(`/summaries/years/${year}`);

export async function getExpenses(month: string): Promise<Expense[]> {
  const items = await apiRequest<ApiExpense[]>(`/expenses?month=${month}`);
  return items.map(mapExpense);
}

export async function getOtherIncomes(month: string): Promise<OtherIncome[]> {
  const items = await apiRequest<ApiOtherIncome[]>(`/other-incomes?month=${month}`);
  return items.map(mapOtherIncome);
}

export async function createExpense(expense: Omit<Expense, 'id'>): Promise<Expense> {
  const item = await apiRequest<ApiExpense>('/expenses', {
    method: 'POST',
    ...jsonBody({ spentOn: expense.date, amount: expense.amount, categoryCode: expense.category, note: expense.note || null }),
  });
  return mapExpense(item);
}

export const deleteExpense = (id: string) => apiRequest<void>(`/expenses/${id}`, { method: 'DELETE' });

export const saveMainIncome = (month: string, amount: number) =>
  apiRequest<unknown>(`/main-income/${month}`, { method: 'PUT', ...jsonBody({ amount }) });

export async function createOtherIncome(income: Omit<OtherIncome, 'id'>): Promise<OtherIncome> {
  const item = await apiRequest<ApiOtherIncome>('/other-incomes', {
    method: 'POST',
    ...jsonBody({ receivedOn: income.date, amount: income.amount, note: income.note }),
  });
  return mapOtherIncome(item);
}

export async function updateOtherIncome(income: OtherIncome): Promise<OtherIncome> {
  const item = await apiRequest<ApiOtherIncome>(`/other-incomes/${income.id}`, {
    method: 'PUT',
    ...jsonBody({ receivedOn: income.date, amount: income.amount, note: income.note }),
  });
  return mapOtherIncome(item);
}

export const deleteOtherIncome = (id: string) => apiRequest<void>(`/other-incomes/${id}`, { method: 'DELETE' });

export const saveInvestGoal = (year: number, amount: number) =>
  apiRequest<unknown>(`/invest-goals/${year}`, { method: 'PUT', ...jsonBody({ amount }) });

export const deleteInvestGoal = (year: number) =>
  apiRequest<void>(`/invest-goals/${year}`, { method: 'DELETE' });
