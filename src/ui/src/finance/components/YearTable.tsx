import { Fragment, type ReactNode } from 'react';
import { CATEGORIES } from '../data/categories';
import type { CategoryId, Expense, IncomeByMonth } from '../types';
import { MONTHS_SHORT, formatCompact, formatVnd, monthPrefix } from '../utils/format';
import type { YearSummary } from '../../services/finance-api';

interface Props {
  year: number;
  selectedMonth: number;
  lastMonthWithData: number;
  expenses: Expense[];
  incomes: IncomeByMonth;
  apiSummary?: YearSummary;
  onSelectMonth: (month: number) => void;
  canPrevYear: boolean;
  canNextYear: boolean;
  onSelectYear: (year: number) => void;
}

const COLS = MONTHS_SHORT.length + 2;

export function YearTable({
  year,
  selectedMonth,
  lastMonthWithData,
  expenses,
  incomes,
  apiSummary,
  onSelectMonth,
  canPrevYear,
  canNextYear,
  onSelectYear,
}: Props) {
  const grid = Object.fromEntries(CATEGORIES.map((c) => [c.id, Array<number>(12).fill(0)])) as Record<CategoryId, number[]>;
  if (apiSummary) {
    for (const month of apiSummary.months) {
      const index = Number(month.month.slice(5, 7)) - 1;
      for (const category of month.byCategory) {
        const match = CATEGORIES.find(({ id }) => id === category.code);
        if (match) grid[match.id][index] = category.total;
      }
    }
  } else {
    for (const e of expenses) {
      if (!e.date.startsWith(`${year}-`)) continue;
      grid[e.category][Number(e.date.slice(5, 7)) - 1] += e.amount;
    }
  }
  const months = MONTHS_SHORT.map((_, m) => m);
  const apiMonths = apiSummary?.months;
  const mainIncome = months.map((m) => apiMonths?.[m]?.income.main ?? incomes[monthPrefix(year, m)]?.main ?? 0);
  const otherIncome = months.map((m) => apiMonths?.[m]?.income.other ?? incomes[monthPrefix(year, m)]?.other ?? 0);
  const totalIncome = months.map((m) => mainIncome[m] + otherIncome[m]);
  const totalSpent = months.map((m) => CATEGORIES.reduce((acc, c) => acc + grid[c.id][m], 0));
  const net = months.map((m) => totalIncome[m] - totalSpent[m]);
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

  const cellText = (value: number, m: number) =>
    m > lastMonthWithData ? '' : value === 0 ? '–' : formatCompact(value);

  const row = (label: ReactNode, values: number[], className?: string, signed = false) => {
    const total = sum(values);
    const tone = (v: number) => (signed && v < 0 ? ' is-negative' : '');
    return (
      <tr className={className}>
        <th scope="row" className="sticky-col">{label}</th>
        {values.map((v, m) => (
          <td
            key={m}
            className={`num${m === selectedMonth ? ' is-selected' : ''}${tone(v)}`}
            title={m <= lastMonthWithData ? formatVnd(v) : undefined}
          >
            {cellText(v, m)}
          </td>
        ))}
        <td className={`num col-total${tone(total)}`} title={formatVnd(total)}>{formatCompact(total)}</td>
      </tr>
    );
  };

  return (
    <section className="card year-card" aria-labelledby="year-title">
      <div className="card-head">
        <div>
          <h2 id="year-title" className="card-title">{year} by month</h2>
          <p className="card-sub">Amounts in VND. Select a month to open it.</p>
        </div>
        <nav className="year-switcher" aria-label="Year">
          <button
            type="button"
            className="icon-btn"
            onClick={() => onSelectYear(year - 1)}
            disabled={!canPrevYear}
            aria-label={`Previous year, ${year - 1}`}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="year-label num">{year}</span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => onSelectYear(year + 1)}
            disabled={!canNextYear}
            aria-label={`Next year, ${year + 1}`}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </nav>
      </div>
      <div className="table-scroll" tabIndex={0} aria-label={`${year} income and spending table, scrolls horizontally`}>
        <table className="year-table">
          <thead>
            <tr>
              <th scope="col" className="sticky-col">Category</th>
              {MONTHS_SHORT.map((label, m) => (
                <th key={label} scope="col" className={m === selectedMonth ? 'is-selected' : undefined}>
                  <button type="button" className="month-btn" disabled={m > lastMonthWithData} onClick={() => onSelectMonth(m)}>
                    {label}
                  </button>
                </th>
              ))}
              <th scope="col" className="col-total">Year</th>
            </tr>
          </thead>
          <tbody>
            <tr className="section-row">
              <th scope="rowgroup" colSpan={COLS} className="sticky-col">Income</th>
            </tr>
            {row('Main income', mainIncome)}
            {row('Other income', otherIncome)}
            {row('Total income', totalIncome, 'subtotal-row')}
          </tbody>
          <tbody>
            <tr className="section-row">
              <th scope="rowgroup" colSpan={COLS} className="sticky-col">Spending</th>
            </tr>
            {CATEGORIES.map((c) => (
              <Fragment key={c.id}>
                {row(
                  <>
                    <span className="dot" style={{ background: c.color }} aria-hidden="true" />
                    {c.label}
                  </>,
                  grid[c.id],
                )}
              </Fragment>
            ))}
            {row('Total spent', totalSpent, 'subtotal-row')}
          </tbody>
          <tfoot>{row('Left over', net, undefined, true)}</tfoot>
        </table>
      </div>
    </section>
  );
}
