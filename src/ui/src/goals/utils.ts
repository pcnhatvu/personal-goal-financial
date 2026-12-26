import { daysBetween } from '../utils/dates';
import type { DeadlineGoal, Goal, Todo, YearlyGoal } from './types';

const hoursFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
export const formatHours = (hours: number): string => `${hoursFormat.format(hours)} h`;

export const goalYear = (goal: Goal): number => (goal.kind === 'yearly' ? goal.year : Number(goal.deadline.slice(0, 4)));

export const loggedHours = (goal: Goal): number => goal.serverStats?.loggedHours ?? goal.logs.reduce((acc, l) => acc + l.hours, 0);

export function todoProgress(todos: Todo[]) {
  const done = todos.filter((t) => t.done).length;
  return { done, total: todos.length, percent: todos.length ? (done / todos.length) * 100 : 0 };
}

export type PaceStatus = 'done' | 'not-started' | 'ahead' | 'on-track' | 'behind' | 'missed';

/**
 * Start date for a goal added today for `year`: today when `year` is the current year,
 * otherwise 1 January of that year.
 */
export const newGoalStartDate = (year: number, today: string): string =>
  year === Number(today.slice(0, 4)) ? today : `${year}-01-01`;

export interface YearlyProgress {
  logged: number;
  percent: number;
  /** Share of the goal's period (start date to 31 Dec) elapsed by today, 0 to 100: where the progress should be. */
  pacePercent: number;
  /** Hours logged minus the hours expected by today. */
  diff: number;
  /** Hours per day needed from today to reach the target; 0 when nothing is left to do. */
  perDayNeeded: number;
  status: PaceStatus;
}

export type TargetedGoal = YearlyGoal & { targetHours: number };

export const hasTarget = (goal: YearlyGoal): goal is TargetedGoal => goal.targetHours !== null;

/** Pace towards the hour target; only for goals that have one. */
export function yearlyProgress(goal: TargetedGoal, today: string): YearlyProgress {
  const logged = loggedHours(goal);
  if (goal.serverStats?.pace) {
    const pace = goal.serverStats.pace;
    return {
      logged,
      percent: pace.percent,
      pacePercent: pace.pacePercent,
      diff: pace.diffHours,
      perDayNeeded: pace.perDayNeeded,
      status: pace.status,
    };
  }
  const end = `${goal.year}-12-31`;
  // The pace runs from the start date to 31 Dec, both days included.
  const total = daysBetween(goal.startDate, end) + 1;
  const elapsed = Math.min(total, Math.max(0, daysBetween(goal.startDate, today) + 1));
  const expected = (goal.targetHours * elapsed) / total;
  const diff = logged - expected;
  const left = Math.max(0, goal.targetHours - logged);
  // Days still available to log, today included.
  const daysLeft = today > end ? 0 : today < goal.startDate ? total : daysBetween(today, end) + 1;

  // Within 2% of the target (or half an hour) counts as on track.
  const tolerance = Math.max(0.5, goal.targetHours * 0.02);
  let status: PaceStatus;
  if (logged >= goal.targetHours) status = 'done';
  else if (today > end) status = 'missed';
  else if (today < goal.startDate) status = 'not-started';
  else if (diff > tolerance) status = 'ahead';
  else if (diff >= -tolerance) status = 'on-track';
  else status = 'behind';

  return {
    logged,
    percent: goal.targetHours > 0 ? (logged / goal.targetHours) * 100 : 0,
    pacePercent: (elapsed / total) * 100,
    diff,
    perDayNeeded: left > 0 && daysLeft > 0 ? left / daysLeft : 0,
    status,
  };
}

export type DeadlineState = 'done' | 'upcoming' | 'due-today' | 'overdue';

export function deadlineProgress(goal: DeadlineGoal, today: string) {
  if (goal.serverStats?.due) {
    const { daysLeft, state } = goal.serverStats.due;
    return { daysLeft, state, todos: todoProgress(goal.todos) };
  }
  const daysLeft = daysBetween(today, goal.deadline);
  const todos = todoProgress(goal.todos);
  const state: DeadlineState =
    todos.total > 0 && todos.done === todos.total ? 'done' : daysLeft < 0 ? 'overdue' : daysLeft === 0 ? 'due-today' : 'upcoming';
  return { daysLeft, state, todos };
}

/** "5 days left", "Due today", "3 days overdue", "Completed". */
export function deadlineLabel(daysLeft: number, state: DeadlineState): string {
  if (state === 'done') return 'Completed';
  if (state === 'due-today') return 'Due today';
  const n = Math.abs(daysLeft);
  return `${n} ${n === 1 ? 'day' : 'days'} ${state === 'overdue' ? 'overdue' : 'left'}`;
}
export interface Streak {
  /** Consecutive days with time logged, ending today, or yesterday while today is not logged yet. 0 once a day is missed. */
  current: number;
  /** Longest run of consecutive days with time logged. */
  best: number;
  loggedToday: boolean;
}

/** A daily whole-year goal without an hour target: ticked "done" each day instead of logging time and todos. */
export const isCheckInGoal = (goal: Goal): goal is YearlyGoal => goal.kind === 'yearly' && goal.targetHours === null;

export function streak(goal: Goal, today: string): Streak {
  if (goal.serverStats?.streak) return goal.serverStats.streak;
  const source = isCheckInGoal(goal) ? goal.checkIns : goal.logs.filter((l) => l.hours > 0).map((l) => l.date);
  const days = [...new Set(source.filter((d) => d <= today))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev !== null && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  const current = prev !== null && daysBetween(prev, today) <= 1 ? run : 0;
  return { current, best, loggedToday: prev === today };
}

export const formatDays = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`;