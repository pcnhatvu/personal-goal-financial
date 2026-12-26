import { formatLongDate } from '../../utils/dates';
import type { ApiGoalSummary } from '../../services/goals-api';
import type { DeadlineGoal, Goal, YearlyGoal } from '../types';
import { deadlineLabel, deadlineProgress, formatHours, hasTarget, loggedHours, todoProgress, yearlyProgress } from '../utils';

interface Props {
  year: number;
  today: string;
  goals: Goal[];
  apiSummary?: ApiGoalSummary;
}

export function GoalsKpis({ year, today, goals, apiSummary }: Props) {
  const yearly = goals.filter((g): g is YearlyGoal => g.kind === 'yearly');
  const deadlines = goals.filter((g): g is DeadlineGoal => g.kind === 'deadline');
  // Only goals with an hour target can be completed and count towards the planned hours.
  const targeted = yearly.filter(hasTarget);
  const localCompleted =
    targeted.filter((g) => yearlyProgress(g, today).status === 'done').length +
    deadlines.filter((g) => deadlineProgress(g, today).state === 'done').length;
  const localTodos = todoProgress(goals.flatMap((g) => g.todos));
  const localNext = deadlines
    .map((g) => ({ goal: g, ...deadlineProgress(g, today) }))
    .filter((d) => d.state !== 'done')
    .sort((a, b) => a.goal.deadline.localeCompare(b.goal.deadline))[0];
  const completed = apiSummary?.counts.completed ?? localCompleted;
  const logged = apiSummary?.hours.logged ?? yearly.reduce((acc, g) => acc + loggedHours(g), 0);
  const planned = apiSummary?.hours.planned ?? targeted.reduce((acc, g) => acc + g.targetHours, 0);
  const percentPlanned = apiSummary?.hours.percent ?? (planned > 0
    ? (targeted.reduce((acc, g) => acc + loggedHours(g), 0) / planned) * 100
    : null);
  const todos = apiSummary?.todos ?? localTodos;
  const next = apiSummary
    ? apiSummary.nextDeadline
    : localNext
      ? {
          title: localNext.goal.title,
          deadline: localNext.goal.deadline,
          daysLeft: localNext.daysLeft,
          state: localNext.state,
        }
      : null;

  return (
    <section className="kpis kpis-4" aria-label={`Goals in ${year} at a glance`}>
      <div className="kpi">
        <span className="kpi-label">Goals in {year}</span>
        <span className="kpi-value num">{goals.length}</span>
        <span className="kpi-meta num">{apiSummary?.counts.yearly ?? yearly.length} whole-year · {apiSummary?.counts.deadline ?? deadlines.length} with deadline</span>
        <span className="kpi-meta num">{completed} completed</span>
      </div>
      <div className="kpi">
        <span className="kpi-label">Time logged</span>
        <span className="kpi-value num">{formatHours(logged)}</span>
        <span className="kpi-meta num">of {formatHours(planned)} planned</span>
        <span className="kpi-meta num">{planned > 0 ? `${(percentPlanned ?? 0).toFixed(0)}% of planned hours` : yearly.length ? 'No hour targets set' : 'No whole-year goals yet'}</span>
      </div>
      <div className="kpi">
        <span className="kpi-label">Todos done</span>
        <span className="kpi-value num">
          {todos.done} <span className="kpi-value-of">of {todos.total}</span>
        </span>
        <span className="kpi-meta num">{todos.total - todos.done} still open</span>
      </div>
      <div className="kpi">
        <span className="kpi-label">Next deadline</span>
        {next ? (
          <>
            <span className={`kpi-value num${next.state === 'overdue' ? ' is-negative' : ''}`}>{deadlineLabel(next.daysLeft, next.state)}</span>
            <span className="kpi-meta kpi-meta-clip" title={next.title}>{next.title}</span>
            <span className="kpi-meta">{formatLongDate(next.deadline)}</span>
          </>
        ) : (
          <>
            <span className="kpi-value">None</span>
            <span className="kpi-meta">{deadlines.length || apiSummary?.counts.deadline ? 'Every deadline goal is done' : 'No deadline goals yet'}</span>
          </>
        )}
      </div>
    </section>
  );
}