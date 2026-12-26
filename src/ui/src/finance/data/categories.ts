import type { Category, CategoryId } from '../types';

export const CATEGORIES: Category[] = [
  { id: 'eat', label: 'Eat', hint: 'Meals, coffee, groceries', color: 'var(--cat-eat)' },
  { id: 'move', label: 'Move', hint: 'Grab, fuel, parking, tickets', color: 'var(--cat-move)' },
  { id: 'invest', label: 'Invest', hint: 'Funds, stocks, gold, savings', color: 'var(--cat-invest)' },
  { id: 'mandatory', label: 'Mandatory', hint: 'Rent, utilities, phone, insurance', color: 'var(--cat-mandatory)' },
  { id: 'incurred', label: 'Incurred', hint: 'Unplanned: repairs, doctor, gifts', color: 'var(--cat-incurred)' },
  { id: 'others', label: 'Others', hint: 'Everything else', color: 'var(--cat-others)' },
];

export const CATEGORY_BY_ID: Record<CategoryId, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
) as Record<CategoryId, Category>;

/** Fixed or planned outflows, hidden in the "Day-to-day" chart view. */
export const FIXED_CATEGORIES: CategoryId[] = ['mandatory', 'invest'];
