import { InvestGoalKpi } from './InvestGoalKpi';
import type { Expense, MonthlyIncome } from '../types';
import { formatCompact, formatVnd, sumAmounts, totalsByCategory } from '../utils/format';

interface Props {
  monthExpenses: Expense[];
  income: MonthlyIncome;
  previousMonthTotal: number;
  daysElapsed: number;
  comparisonLabel: string;
  isPartialMonth: boolean;
  year: { label: number; income: number; spent: number; invested: number; isPartial: boolean };
  investGoal: number | undefined;
  onSaveInvestGoal: (amount: number | undefined) => void;
}

export function KpiStrip({ monthExpenses, income, previousMonthTotal, daysElapsed, comparisonLabel, isPartialMonth, year, investGoal, onSaveInvestGoal }: Props) {
  const yearLeft = year.income - year.spent;
  const total = sumAmounts(monthExpenses);
  const incomeTotal = income.main + income.other;
  const leftOver = incomeTotal - total;
  const average = daysElapsed > 0 ? total / daysElapsed : 0;
  const totals = totalsByCategory(monthExpenses);
  const delta = previousMonthTotal > 0 ? (total - previousMonthTotal) / previousMonthTotal : null;

  return (
    <section className="kpis" aria-label="Month at a glance">
      <div className="kpi">
        <span className="kpi-label">Income</span>
        <span className="kpi-value num">{formatVnd(incomeTotal)}</span>
        <span className="kpi-meta num">Main {formatVnd(income.main)}</span>
        <span className="kpi-meta num">Other {formatVnd(income.other)}</span>
      </div>
      <div className="kpi">
        <span className="kpi-label">Spent{isPartialMonth ? ' so far' : ''}</span>
        <span className="kpi-value num">{formatVnd(total)}</span>
        {delta === null ? (
          <span className="kpi-meta">No data for the previous month</span>
        ) : (
          <span className={`kpi-meta ${delta > 0 ? 'is-up' : 'is-down'}`}>
            {delta > 0 ? '▲' : '▼'} {Math.abs(delta * 100).toFixed(1)}% {comparisonLabel}
          </span>
        )}
      </div>
      <div className="kpi">
        <span className="kpi-label">Left over{isPartialMonth ? ' so far' : ''}</span>
        <span className={`kpi-value num${leftOver < 0 ? ' is-negative' : ''}`}>{formatVnd(leftOver)}</span>
        <span className="kpi-meta">
          {incomeTotal === 0
            ? 'Add this month’s income to see what is left'
            : leftOver < 0
              ? `Overspent by ${((-leftOver / incomeTotal) * 100).toFixed(0)}% of income`
              : `${((leftOver / incomeTotal) * 100).toFixed(0)}% of income not spent`}
        </span>
      </div>
      <div className="kpi">
        <span className="kpi-label">Daily average</span>
        <span className="kpi-value num">{formatVnd(Math.round(average))}</span>
        <span className="kpi-meta">over {daysElapsed} {daysElapsed === 1 ? 'day' : 'days'}</span>
      </div>
      <div className="kpi">
        <span className="kpi-label">Left over in {year.label}{year.isPartial ? ' so far' : ''}</span>
        <span className={`kpi-value num${yearLeft < 0 ? ' is-negative' : ''}`}>{formatVnd(yearLeft)}</span>
        <span className="kpi-meta num" title={formatVnd(year.income)}>Income {formatCompact(year.income)}</span>
        <span className="kpi-meta num" title={formatVnd(year.spent)}>Spent {formatCompact(year.spent)}</span>
      </div>
      <InvestGoalKpi
        key={year.label}
        year={year.label}
        isPartial={year.isPartial}
        invested={year.invested}
        investedThisMonth={totals.invest}
        goal={investGoal}
        onSaveGoal={onSaveInvestGoal}
      />
    </section>
  );
}
