import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Chevron, PeriodSwitcher } from '../components/AppHeader';
import { ApiError, checkApi, type ApiHealth } from '../services/api';
import {
  createGoal,
  createTimeLog,
  createTodo,
  deleteCheckIn,
  deleteGoal,
  deleteTimeLog,
  deleteTodo,
  getGoalSummary,
  getGoals,
  getGoalsYears,
  getGoalTimeLogs,
  mapGoal,
  setCheckIn,
  updateGoal,
  updateTodo,
  type ApiGoalSummary,
} from '../services/goals-api';
import { toISODate } from '../utils/dates';
import { AddGoalForm } from './components/AddGoalForm';
import { GoalCard } from './components/GoalCard';
import { GoalsKpis } from './components/GoalsKpis';
import { GoalTimeBreakdown } from './components/GoalTimeBreakdown';
import { PlusIcon } from './components/TodoList';
import { generateSampleGoals } from './data/sampleGoals';
import type { Goal } from './types';
import { deadlineProgress, goalYear, isCheckInGoal, streak } from './utils';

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

export function GoalsPage({ renderHeader, reportApiState }: Props) {
  const [goals, setGoals] = useState<Goal[]>(() => generateSampleGoals(NOW));
  const [year, setYear] = useState(NOW.getFullYear());
  const [today, setToday] = useState(INITIAL_TODAY);
  const [mode, setMode] = useState<DataMode>('checking');
  const [yearRange, setYearRange] = useState<{ firstYear: number; lastYear: number; currentYear: number; today: string } | null>(null);
  const [liveYear, setLiveYear] = useState<{ year: number; goals: Goal[]; summary: ApiGoalSummary } | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set());
  // Set by the add row so focus moves to the form only after a click, not on year changes.
  const focusAfterToggle = useRef(false);

  useEffect(() => {
    if (!focusAfterToggle.current) return;
    focusAfterToggle.current = false;
    if (adding) document.getElementById('goal-title')?.focus();
  }, [adding]);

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
        const range = await getGoalsYears();
        if (cancelled) return;
        setYearRange(range);
        setToday(range.today);
        setYear(range.currentYear);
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
    void Promise.all([getGoals(year), getGoalSummary(year)]).then(async ([apiGoals, summary]) => {
      const loaded = apiGoals.map((goal) => mapGoal(goal, today));
      const opened = loaded.filter((goal) => openIds.has(goal.id));
      const logs = await Promise.all(opened.map((goal) => getGoalTimeLogs(goal.id)));
      if (cancelled) return;
      const logsById = new Map(opened.map((goal, index) => [goal.id, logs[index]]));
      const withLogs = loaded.map((goal) => ({ ...goal, logs: logsById.get(goal.id) ?? goal.logs }));
      setLiveYear({ year, goals: withLogs, summary });
      setApiError(null);
    }).catch((error: unknown) => {
      if (cancelled) return;
      if (isUnavailable(error)) {
        setMode('sample');
        reportApiState(unavailableHealth(error));
        setApiError('Database unavailable. Switched to sample data; changes will not be saved.');
      } else {
        setApiError(errorMessage(error));
      }
    });
    return () => { cancelled = true; };
  }, [mode, yearRange, year, today, openIds, refreshKey, reportApiState]);

  const isLive = mode === 'api' && liveYear?.year === year;
  const visibleGoals = isLive ? liveYear.goals : goals;
  const yearGoals = useMemo(() => visibleGoals.filter((goal) => goalYear(goal) === year), [visibleGoals, year]);
  const yearly = yearGoals.filter((goal) => goal.kind === 'yearly');
  // Open deadlines first, soonest first; completed ones last.
  const deadlines = yearGoals
    .filter((goal) => goal.kind === 'deadline')
    .map((goal) => ({ goal, done: deadlineProgress(goal, today).state === 'done' }))
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.goal.kind === 'deadline' && b.goal.kind === 'deadline' ? a.goal.deadline.localeCompare(b.goal.deadline) : 0))
    .map(({ goal }) => goal);

  const firstYear = mode === 'api' ? yearRange?.firstYear ?? year : Math.min(year, ...goals.map(goalYear));
  const lastYear = mode === 'api' ? yearRange?.lastYear ?? year : Number(today.slice(0, 4)) + 1;

  useEffect(() => {
    const currentYear = Number(today.slice(0, 4));
    const needsDailyCheckIn = visibleGoals.filter(
      (goal) => goal.daily && goalYear(goal) === currentYear && goal.startDate <= today && !streak(goal, today).loggedToday,
    );
    if (needsDailyCheckIn.length === 0) return;
    setOpenIds((previous) => {
      const next = new Set(previous);
      for (const goal of needsDailyCheckIn) next.add(goal.id);
      return next.size === previous.size ? previous : next;
    });
  }, [visibleGoals, today]);

  function switchToSample(error: unknown) {
    setMode('sample');
    reportApiState(unavailableHealth(error));
    setApiError('Database unavailable. Switched to sample data; changes will not be saved.');
  }

  async function mutate(write: () => Promise<unknown>, fallback: () => void, onSuccess?: () => void) {
    setApiError(null);
    if (mode !== 'api') {
      fallback();
      onSuccess?.();
      return;
    }
    try {
      await write();
      onSuccess?.();
      setRefreshKey((key) => key + 1);
    } catch (error) {
      if (isUnavailable(error)) {
        switchToSample(error);
        fallback();
        onSuccess?.();
      } else {
        setApiError(errorMessage(error));
      }
    }
  }

  async function syncGoalChange(updated: Goal) {
    const old = visibleGoals.find((goal) => goal.id === updated.id);
    if (!old) throw new Error('The goal is no longer in the current list.');

    if (
      old.title !== updated.title ||
      old.daily !== updated.daily ||
      (old.kind === 'yearly' && updated.kind === 'yearly' && (old.targetAmount !== updated.targetAmount || old.unit !== updated.unit)) ||
      (old.kind === 'deadline' && updated.kind === 'deadline' && old.deadline !== updated.deadline)
    ) {
      await updateGoal(updated.id, {
        title: updated.title,
        daily: updated.daily,
        ...(updated.kind === 'yearly' ? {
          ...(updated.targetAmount !== null ? { targetAmount: updated.targetAmount } : {}),
          unit: updated.unit,
        } : {}),
        ...(updated.kind === 'deadline' ? { deadline: updated.deadline } : {}),
      });
    }

    const nextTodos = new Map(updated.todos.map((todo) => [todo.id, todo]));
    for (const oldTodo of old.todos) {
      const nextTodo = nextTodos.get(oldTodo.id);
      if (!nextTodo) await deleteTodo(old.id, oldTodo.id);
      else {
        nextTodos.delete(oldTodo.id);
        if (oldTodo.text !== nextTodo.text || oldTodo.done !== nextTodo.done) {
          await updateTodo(old.id, oldTodo.id, { text: nextTodo.text, done: nextTodo.done });
        }
      }
    }
    for (const todo of nextTodos.values()) await createTodo(old.id, todo.text);

    const nextLogs = new Map(updated.logs.map((log) => [log.id, log]));
    for (const oldLog of old.logs) {
      const nextLog = nextLogs.get(oldLog.id);
      if (!nextLog) await deleteTimeLog(old.id, oldLog.id);
      else nextLogs.delete(oldLog.id);
    }
    for (const log of nextLogs.values()) await createTimeLog(old.id, log);

    if (old.kind === 'yearly' && updated.kind === 'yearly') {
      const newCheckIns = new Set(updated.checkIns);
      for (const date of old.checkIns) {
        if (!newCheckIns.has(date)) await deleteCheckIn(old.id, date);
        else newCheckIns.delete(date);
      }
      for (const date of newCheckIns) await setCheckIn(old.id, date);
    }
  }

  const update = (goal: Goal) => {
    const old = visibleGoals.find((item) => item.id === goal.id);
    const completedDailyToday = !!old && old.daily && goal.daily && !streak(old, today).loggedToday && (
      isCheckInGoal(goal) ? goal.checkIns.includes(today) : goal.logs.some((log) => log.date === today && log.amount > 0)
    );
    const addedTimeLog = !!old && goal.logs.some((log) => !old.logs.some((previousLog) => previousLog.id === log.id));
    const closeGoal = () => {
      if (completedDailyToday || addedTimeLog) {
        setOpenIds((previous) => {
          const next = new Set(previous);
          next.delete(goal.id);
          return next;
        });
      }
    };
    if (mode !== 'api') {
      setGoals((previous) => previous.map((item) => item.id === goal.id ? goal : item));
      closeGoal();
      return;
    }
    void mutate(
      () => syncGoalChange(goal),
      () => setGoals((previous) => previous.map((item) => item.id === goal.id ? goal : item)),
      closeGoal,
    );
  };

  const remove = (goal: Goal) => {
    const fallback = () => {
      setGoals((previous) => previous.filter((item) => item.id !== goal.id));
      setMsg(`Removed “${goal.title}”.`);
    };
    if (mode !== 'api') {
      fallback();
      return;
    }
    void mutate(async () => {
      await deleteGoal(goal.id);
      setMsg(`Removed “${goal.title}”.`);
    }, fallback);
  };

  const toggle = (goal: Goal) =>
    setOpenIds((previous) => {
      const next = new Set(previous);
      if (!next.delete(goal.id)) next.add(goal.id);
      return next;
    });

  const item = (goal: Goal) => (
    <GoalCard key={goal.id} goal={goal} today={today} open={openIds.has(goal.id)} onToggle={toggle} onChange={update} onRemove={remove} />
  );

  const toggleAdding = (open: boolean) => {
    focusAfterToggle.current = true;
    setAdding(open);
  };

  return (
    <>
      {renderHeader(
        <PeriodSwitcher
          label="year"
          title={`${year}`}
          canPrev={year > firstYear}
          canNext={year < lastYear}
          onPrev={() => setYear(year - 1)}
          onNext={() => setYear(year + 1)}
        />,
        isLive ? 'live' : 'sample',
      )}
      <main className="page">
        {apiError && <p className="api-message is-error" role="alert">{apiError}</p>}
        <GoalsKpis year={year} today={today} goals={yearGoals} apiSummary={isLive ? liveYear.summary : undefined} />

        <div className={`card goal-list add-goal${adding ? ' is-open' : ''}`}>
          <h2 className="goal-row-heading">
            <button
              type="button"
              className="goal-row add-goal-row"
              onClick={() => toggleAdding(!adding)}
              aria-expanded={adding}
              aria-controls="add-goal-panel"
            >
              <span className="goal-chevron"><Chevron dir="right" /></span>
              <span className="goal-row-main">
                <span className="goal-row-title add-goal-title"><PlusIcon /> Add a goal for {year}</span>
                <span className="goal-row-meta">Whole-year, with or without hours, or with a deadline and todos</span>
              </span>
            </button>
          </h2>
          {adding && (
            <AddGoalForm
              key={year}
              year={year}
              today={today}
              onAdd={(goal) => {
                if (mode !== 'api') {
                  setGoals((previous) => [...previous, goal]);
                  setOpenIds((previous) => new Set(previous).add(goal.id));
                  setMsg(null);
                  return;
                }
                const input = {
                  kind: goal.kind,
                  year,
                  title: goal.title,
                  daily: goal.daily,
                  ...(goal.kind === 'yearly' ? {
                    ...(goal.targetAmount !== null ? { targetAmount: goal.targetAmount } : {}),
                    unit: goal.unit,
                  } : {}),
                  ...(goal.kind === 'deadline' ? { deadline: goal.deadline } : {}),
                };
                void mutate(async () => {
                  const created = await createGoal(input);
                  const mapped = mapGoal(created, today);
                  setOpenIds((previous) => new Set(previous).add(mapped.id));
                  setMsg(null);
                }, () => {
                  setGoals((previous) => [...previous, goal]);
                  setOpenIds((previous) => new Set(previous).add(goal.id));
                  setMsg(null);
                });
              }}
            />
          )}
        </div>
        <p className="visually-hidden" aria-live="polite">{msg}</p>

        <section className="goal-section" aria-labelledby="deadline-goals-title">
          <div className="goal-section-head">
            <h2 id="deadline-goals-title" className="card-title">Goals with a deadline <span className="goal-section-count num">{deadlines.length}</span></h2>
            <p className="card-sub">Soonest first. A goal is done when all its todos are ticked.</p>
          </div>
          {deadlines.length ? (
            <ul className="card goal-list">{deadlines.map(item)}</ul>
          ) : (
            <p className="empty-inline">No deadline goals in {year}. Use “Add a goal” above, for example “Get an AWS certificate by 30 June”.</p>
          )}
        </section>

        <section className="goal-section" aria-labelledby="yearly-goals-title">
          <div className="goal-section-head">
            <h2 id="yearly-goals-title" className="card-title">Whole-year goals <span className="goal-section-count num">{yearly.length}</span></h2>
            <p className="card-sub">
              Hours logged against each goal’s yearly target.
              {year === Number(today.slice(0, 4)) && <> The <span className="pace-key" aria-hidden="true" /> marker shows where you should be today.</>}
            </p>
          </div>
          {yearly.length ? (
            <ul className="card goal-list">{yearly.map(item)}</ul>
          ) : (
            <p className="empty-inline">No whole-year goals for {year}. Use “Add a goal” above, for example “Read books, 365 hours”.</p>
          )}
        </section>

        <GoalTimeBreakdown
          key={`all-goals-time-${year}`}
          id="all-goals-time"
          title="Progress by goal"
          description="Monthly amounts are shown in each goal’s own unit; different units are not combined."
          emptyText={`No measurable goals in ${year}.`}
          year={year}
          today={today}
          goals={[...deadlines, ...yearly.filter((goal) => goal.targetAmount !== null)]}
          apiTime={isLive ? liveYear.summary.time : undefined}
        />
      </main>
    </>
  );
}
