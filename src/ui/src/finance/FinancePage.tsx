import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { PeriodSwitcher } from '../components/AppHeader';
import type { ApiHealth } from '../services/api';
import { ApiError, checkApi } from '../services/api';
import {
  createExpense,
  createOtherIncome,
  deleteExpense,
  deleteInvestGoal,
  deleteOtherIncome,
  getExpenses,
  getFinanceMonth,
  getFinanceYear,
  getFinanceYears,
  getOtherIncomes,
  saveInvestGoal,
  saveMainIncome,
  updateOtherIncome,
  type FinanceYearRange,
  type MonthSummary,
  type YearSummary,
} from '../services/finance-api';
import { AddExpenseForm } from './components/AddExpenseForm';
import { CategoryBreakdown } from './components/CategoryBreakdown';
import { DailySpendChart } from './components/DailySpendChart';
import { KpiStrip } from './components/KpiStrip';
import { TransactionList } from './components/TransactionList';
import { YearTable } from './components/YearTable';
import { generateSampleExpenses, generateSampleInvestGoals, generateSampleMainIncome, generateSampleOtherIncome } from './data/sampleExpenses';
import { MainIncomeCard, OtherIncomeCard } from './components/IncomeCards';
import type { CategoryId, Expense, IncomeByMonth, InvestGoalByYear, MainIncomeByMonth, MonthCursor, OtherIncome } from './types';
import { daysInMonth, formatMonth, inMonth, monthPrefix, sumAmounts, toISODate, totalsByCategory } from './utils/format';

const NOW = new Date();
const INITIAL_TODAY = toISODate(NOW);
type DataMode = 'checking' | 'sample' | 'api';

interface Props {
  renderHeader: (switcher: ReactNode, dataSource: 'live' | 'sample') => ReactNode;
  reportApiState: (state: ApiHealth) => void;
}

function isUnavailable(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.status === 503);
}

function unavailableHealth(error: unknown): ApiHealth {
  return error instanceof ApiError && error.status === 503 ? 'no-database' : 'offline';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'The request failed.';
}

export function FinancePage({ renderHeader, reportApiState }: Props) {
  const [expenses, setExpenses] = useState<Expense[]>(() => generateSampleExpenses(NOW));
  const [mainIncomes, setMainIncomes] = useState<MainIncomeByMonth>(() => generateSampleMainIncome(NOW));
  const [otherIncomes, setOtherIncomes] = useState<OtherIncome[]>(() => generateSampleOtherIncome(NOW));
  const [investGoals, setInvestGoals] = useState<InvestGoalByYear>(() => generateSampleInvestGoals(NOW));
  const [cursor, setCursor] = useState<MonthCursor>({ year: NOW.getFullYear(), month: NOW.getMonth() });
  const [focus, setFocus] = useState<CategoryId | 'all'>('all');
  const [mode, setMode] = useState<DataMode>('checking');
  const [today, setToday] = useState(INITIAL_TODAY);
  const [yearRange, setYearRange] = useState<FinanceYearRange | null>(null);
  const [liveMonth, setLiveMonth] = useState<{ key: string; summary: MonthSummary; expenses: Expense[]; otherIncomes: OtherIncome[] } | null>(null);
  const [liveYear, setLiveYear] = useState<{ year: number; summary: YearSummary } | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const { year, month } = cursor;
  const monthKey = monthPrefix(year, month);
  const isCurrentMonth = year === Number(today.slice(0, 4)) && month === Number(today.slice(5, 7)) - 1;
  const currentYear = Number(today.slice(0, 4));
  const currentMonth = Number(today.slice(5, 7)) - 1;
  const isApiMonth = mode === 'api' && liveMonth?.key === monthKey;
  const isApiYear = mode === 'api' && liveYear?.year === year;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const health = await checkApi();
      if (cancelled) return;
      reportApiState(health);
      if (health !== 'online') {
        setMode('sample');
        return;
      }
      try {
        const range = await getFinanceYears();
        if (cancelled) return;
        setYearRange(range);
        setToday(range.today);
        setCursor({ year: currentYearFrom(range.today), month: currentMonthFrom(range.today) });
        setMode('api');
      } catch (error) {
        if (cancelled) return;
        setApiError(isUnavailable(error) ? 'Database unavailable. Using sample data; changes will not be saved.' : errorMessage(error));
        if (isUnavailable(error)) reportApiState(unavailableHealth(error));
        setMode('sample');
      }
    })();
    return () => { cancelled = true; };
  }, [reportApiState]);

  useEffect(() => {
    if (mode !== 'api' || !yearRange) return;
    let cancelled = false;
    setLoading(true);
    setApiError(null);
    void Promise.all([
      getFinanceMonth(monthKey),
      getExpenses(monthKey),
      getOtherIncomes(monthKey),
      getFinanceYear(year),
    ]).then(([summary, monthExpenses, monthOtherIncomes, yearSummary]) => {
      if (cancelled) return;
      setLiveMonth({ key: monthKey, summary, expenses: monthExpenses, otherIncomes: monthOtherIncomes });
      setLiveYear({ year, summary: yearSummary });
      setLoading(false);
    }).catch((error: unknown) => {
      if (cancelled) return;
      setLoading(false);
      if (isUnavailable(error)) {
        setMode('sample');
        reportApiState(unavailableHealth(error));
        setApiError('Database unavailable. Switched to sample data; changes will not be saved.');
      } else {
        setApiError(errorMessage(error));
      }
    });
    return () => { cancelled = true; };
  }, [mode, yearRange, monthKey, year, refreshKey, reportApiState]);

  const mockFirstYear = useMemo(() => {
    const years = [
      currentYear,
      ...expenses.map((e) => Number(e.date.slice(0, 4))),
      ...otherIncomes.map((i) => Number(i.date.slice(0, 4))),
      ...Object.keys(mainIncomes).map((k) => Number(k.slice(0, 4))),
    ];
    return Math.min(...years);
  }, [expenses, otherIncomes, mainIncomes, currentYear]);
  const firstYear = mode === 'api' ? yearRange?.firstYear ?? currentYear : mockFirstYear;

  const sampleMonthExpenses = useMemo(() => inMonth(expenses, year, month), [expenses, year, month]);
  const monthExpenses = isApiMonth ? liveMonth.expenses : sampleMonthExpenses;
  const daysElapsed = isApiMonth ? liveMonth.summary.daysElapsed : isCurrentMonth ? Number(today.slice(8, 10)) : daysInMonth(year, month);
  const previousMonthTotal = isApiMonth
    ? liveMonth.summary.comparison.previousSpent
    : previousMonthTotalFor(expenses, year, month, isCurrentMonth, daysElapsed);
  const totals = useMemo(() => totalsByCategory(monthExpenses), [monthExpenses]);
  const firstDay = `${monthKey}-01`;
  const lastDay = isCurrentMonth ? today : `${monthKey}-${daysInMonth(year, month)}`;
  const monthOtherIncomes = isApiMonth ? liveMonth.otherIncomes : otherIncomes.filter((i) => i.date.startsWith(monthKey));
  const income = isApiMonth
    ? { main: liveMonth.summary.income.main, other: liveMonth.summary.income.other }
    : { main: mainIncomes[monthKey] ?? 0, other: sumAmounts(monthOtherIncomes) };
  const sampleIncomeByMonth = useMemo(() => {
    const byMonth: IncomeByMonth = {};
    for (const [key, main] of Object.entries(mainIncomes)) byMonth[key] = { main, other: 0 };
    for (const item of otherIncomes) {
      const key = item.date.slice(0, 7);
      byMonth[key] = { main: byMonth[key]?.main ?? 0, other: (byMonth[key]?.other ?? 0) + item.amount };
    }
    return byMonth;
  }, [mainIncomes, otherIncomes]);
  const sampleYearSummary = useMemo(() => {
    const prefix = `${year}-`;
    const incomeTotal = Object.entries(sampleIncomeByMonth)
      .filter(([key]) => key.startsWith(prefix))
      .reduce((acc, [, item]) => acc + item.main + item.other, 0);
    const yearExpenses = expenses.filter((e) => e.date.startsWith(prefix));
    const spent = sumAmounts(yearExpenses);
    const invested = sumAmounts(yearExpenses.filter((e) => e.category === 'invest'));
    return { label: year, income: incomeTotal, spent, invested, isPartial: year === currentYear };
  }, [sampleIncomeByMonth, expenses, year, currentYear]);
  const yearSummary = isApiYear
    ? { label: year, income: liveYear.summary.income.total, spent: liveYear.summary.spent, invested: liveYear.summary.invested, isPartial: liveYear.summary.isPartial }
    : sampleYearSummary;
  const investGoal = isApiYear ? liveYear.summary.investGoal?.amount : investGoals[year];

  const mutate = async (write: () => Promise<unknown>, fallback: () => void) => {
    setApiError(null);
    if (mode !== 'api') {
      fallback();
      return;
    }
    try {
      await write();
      setRefreshKey((key) => key + 1);
    } catch (error) {
      if (isUnavailable(error)) {
        setMode('sample');
        reportApiState(unavailableHealth(error));
        setApiError('Database unavailable. Switched to sample data; changes will not be saved.');
        fallback();
      } else {
        setApiError(errorMessage(error));
      }
    }
  };

  const goTo = (m: number) => setCursor({ year, month: m });
  const step = (delta: number) => {
    const index = year * 12 + month + delta;
    setCursor({ year: Math.floor(index / 12), month: index % 12 });
  };
  const goToYear = (selectedYear: number) =>
    setCursor({ year: selectedYear, month: selectedYear === currentYear ? Math.min(month, currentMonth) : month });

  return (
    <>
      {renderHeader(
        <PeriodSwitcher
          label="month"
          title={formatMonth(year, month)}
          canPrev={year > firstYear || month > 0}
          canNext={!isCurrentMonth && (year < currentYear || month < currentMonth)}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
        />,
        isApiMonth && isApiYear ? 'live' : 'sample',
      )}
      <main className="page">
        {(apiError || (loading && mode === 'api')) && (
          <p className={apiError ? 'api-message is-error' : 'api-message'} role={apiError ? 'alert' : 'status'}>
            {apiError ?? 'Loading saved finance data…'}
          </p>
        )}
        <KpiStrip
          monthExpenses={monthExpenses}
          income={income}
          previousMonthTotal={previousMonthTotal}
          daysElapsed={daysElapsed}
          isPartialMonth={isApiMonth ? liveMonth.summary.isPartial : isCurrentMonth}
          year={yearSummary}
          investGoal={investGoal}
          onSaveInvestGoal={(amount) => void mutate(
            () => amount === undefined ? deleteInvestGoal(year) : saveInvestGoal(year, amount),
            () => setInvestGoals((goals) => {
              const next = { ...goals };
              if (amount === undefined) delete next[year];
              else next[year] = amount;
              return next;
            }),
          )}
          comparisonLabel={isCurrentMonth ? `vs first ${daysElapsed} days of last month` : 'vs previous month'}
        />

        <AddExpenseForm
          defaultDate={lastDay}
          minDate={firstDay}
          maxDate={lastDay}
          onAdd={(expense) => void mutate(
            () => createExpense(expense),
            () => setExpenses((prev) => [...prev, { ...expense, id: crypto.randomUUID() }]),
          )}
        />

        <div className="row row-entries">
          <div className="stack">
            <MainIncomeCard
              key={`main-${monthKey}`}
              monthLabel={formatMonth(year, month)}
              value={income.main}
              onSave={(amount) => void mutate(
                () => saveMainIncome(monthKey, amount),
                () => setMainIncomes((prev) => ({ ...prev, [monthKey]: amount })),
              )}
            />
            <OtherIncomeCard
              key={`other-${monthKey}`}
              monthLabel={formatMonth(year, month)}
              items={monthOtherIncomes}
              defaultDate={lastDay}
              minDate={firstDay}
              maxDate={lastDay}
              onAdd={(item) => void mutate(
                () => createOtherIncome(item),
                () => setOtherIncomes((prev) => [...prev, { ...item, id: crypto.randomUUID() }]),
              )}
              onUpdate={(item) => void mutate(
                () => updateOtherIncome(item),
                () => setOtherIncomes((prev) => prev.map((old) => old.id === item.id ? item : old)),
              )}
              onDelete={(id) => void mutate(
                () => deleteOtherIncome(id),
                () => setOtherIncomes((prev) => prev.filter((item) => item.id !== id)),
              )}
            />
          </div>
          <TransactionList
            expenses={monthExpenses}
            focusCategory={focus}
            onFocus={setFocus}
            onDelete={(id) => void mutate(
              () => deleteExpense(id),
              () => setExpenses((prev) => prev.filter((expense) => expense.id !== id)),
            )}
          />
        </div>

        <div className="row row-charts">
          <DailySpendChart year={year} month={month} expenses={monthExpenses} today={today} focusCategory={focus} />
          <CategoryBreakdown totals={totals} focusCategory={focus} onFocus={setFocus} />
        </div>

        <YearTable
          year={year}
          selectedMonth={month}
          lastMonthWithData={year === currentYear ? currentMonth : year < currentYear ? 11 : -1}
          expenses={expenses}
          incomes={sampleIncomeByMonth}
          apiSummary={isApiYear ? liveYear.summary : undefined}
          onSelectMonth={goTo}
          canPrevYear={year > firstYear}
          canNextYear={year < currentYear}
          onSelectYear={goToYear}
        />
      </main>
    </>
  );
}

function currentYearFrom(today: string): number {
  return Number(today.slice(0, 4));
}

function currentMonthFrom(today: string): number {
  return Number(today.slice(5, 7)) - 1;
}

function previousMonthTotalFor(expenses: Expense[], year: number, month: number, isCurrentMonth: boolean, daysElapsed: number): number {
  const prev = month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 };
  const cutoff = isCurrentMonth ? daysElapsed : 31;
  return sumAmounts(inMonth(expenses, prev.year, prev.month).filter((e) => Number(e.date.slice(8, 10)) <= cutoff));
}
