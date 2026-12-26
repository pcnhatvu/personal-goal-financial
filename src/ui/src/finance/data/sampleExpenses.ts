import type { CategoryId, Expense, InvestGoalByYear, MainIncomeByMonth, OtherIncome } from '../types';
import { monthPrefix, toISODate } from '../utils/format';

// Deterministic PRNG so the sample data is stable between reloads.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EAT_NOTES = ['Breakfast – bánh mì', 'Lunch – cơm tấm', 'Coffee', 'Dinner', 'Groceries', 'Phở'];
const MOVE_NOTES = ['Grab bike', 'Fuel', 'Parking', 'Grab car'];
const INCURRED_NOTES = ['Doctor visit', 'Birthday gift', 'Bike repair', 'Wedding gift'];
const OTHER_NOTES = ['Books', 'Clothes', 'Haircut', 'Netflix', 'Household items'];

/**
 * Sample expenses from 1 January of the previous year up to the given date, so year switching has data.
 * Used as the Finance page's offline fallback when the API or database is unavailable.
 */
export function generateSampleExpenses(until: Date): Expense[] {
  const rand = mulberry32(until.getFullYear());
  const between = (min: number, max: number) => Math.round((min + rand() * (max - min)) / 1000) * 1000;
  const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)];

  const expenses: Expense[] = [];
  let seq = 0;
  const add = (date: string, category: CategoryId, amount: number, note: string) =>
    expenses.push({ id: `s${seq++}`, date, category, amount, note });

  for (const d = new Date(until.getFullYear() - 1, 0, 1); d <= until; d.setDate(d.getDate() + 1)) {
    const iso = toISODate(d);
    const day = d.getDate();

    const meals = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < meals; i++) add(iso, 'eat', between(30_000, 150_000), pick(EAT_NOTES));
    if (rand() < 0.7) add(iso, 'move', between(15_000, 90_000), pick(MOVE_NOTES));

    if (day === 1) add(iso, 'mandatory', 5_000_000, 'Rent');
    if (day === 5) add(iso, 'mandatory', between(550_000, 950_000), 'Electricity & water');
    if (day === 10) {
      add(iso, 'mandatory', 250_000, 'Internet');
      add(iso, 'mandatory', 150_000, 'Phone plan');
    }
    if (day === 15) add(iso, 'invest', 3_000_000, 'Monthly fund contribution');
    if (rand() < 0.03) add(iso, 'invest', between(1_000_000, 2_500_000), 'Gold');

    if (rand() < 0.08) add(iso, 'incurred', between(200_000, 1_500_000), pick(INCURRED_NOTES));
    if (rand() < 0.15) add(iso, 'others', between(50_000, 500_000), pick(OTHER_NOTES));
  }
  return expenses;
}

const OTHER_INCOME_NOTES = ['Freelance project', 'Performance bonus', 'Savings interest', 'Sold old phone', 'Birthday gift', 'Stock dividend'];

/** Sample invest goals: last year's was beaten, this year's is still in progress. */
export function generateSampleInvestGoals(until: Date): InvestGoalByYear {
  return { [until.getFullYear() - 1]: 55_000_000, [until.getFullYear()]: 60_000_000 };
}

/** Months from January of the previous year up to `until`'s month. */
function sampleMonths(until: Date): { year: number; month: number }[] {
  const months = [];
  for (let i = (until.getFullYear() - 1) * 12; i <= until.getFullYear() * 12 + until.getMonth(); i++) {
    months.push({ year: Math.floor(i / 12), month: i % 12 });
  }
  return months;
}

/** Salary for every sample month. */
export function generateSampleMainIncome(until: Date): MainIncomeByMonth {
  const income: MainIncomeByMonth = {};
  for (const { year, month } of sampleMonths(until)) income[monthPrefix(year, month)] = year < until.getFullYear() ? 27_000_000 : 30_000_000;
  return income;
}

/** Zero to three one-off incomes per sample month, never after `until`. */
export function generateSampleOtherIncome(until: Date): OtherIncome[] {
  const rand = mulberry32(until.getFullYear() + 1);
  const items: OtherIncome[] = [];
  for (const { year, month } of sampleMonths(until)) {
    const isLast = year === until.getFullYear() && month === until.getMonth();
    const lastDay = isLast ? until.getDate() : new Date(year, month + 1, 0).getDate();
    const count = Math.floor(rand() * 4);
    for (let i = 0; i < count; i++) {
      const day = 1 + Math.floor(rand() * lastDay);
      items.push({
        id: `inc-${year}-${month}-${i}`,
        date: toISODate(new Date(year, month, day)),
        amount: Math.max(1, Math.round((rand() * 4_000_000) / 100_000)) * 100_000,
        note: OTHER_INCOME_NOTES[Math.floor(rand() * OTHER_INCOME_NOTES.length)],
      });
    }
  }
  return items;
}