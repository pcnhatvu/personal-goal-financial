export type GoalKind = 'yearly' | 'deadline';

export const GOAL_UNITS = ['hours', 'km', 'counts'] as const;

export interface Todo {
  id: string;
  text: string;
  done: boolean;
}

/** A quantity logged toward a goal on one day. */
export interface TimeLog {
  id: string;
  /** Local date, YYYY-MM-DD */
  date: string;
  amount: number;
}

export interface GoalServerStats {
  loggedAmount: number;
  timeLoggedToday: boolean;
  pace: {
    percent: number;
    pacePercent: number;
    diffAmount: number;
    perDayNeeded: number;
    status: 'done' | 'not-started' | 'ahead' | 'on-track' | 'behind' | 'missed';
  } | null;
  due: { daysLeft: number; state: 'done' | 'upcoming' | 'due-today' | 'overdue' } | null;
  streak: { current: number; best: number; loggedToday: boolean } | null;
}

interface GoalBase {
  id: string;
  title: string;
  /** Local date, YYYY-MM-DD: the day the goal was added (1 January when added for a later or earlier year). */
  startDate: string;
  /** Done every day: shows the current and best streak of consecutive logged or checked-in days. */
  daily: boolean;
  /** Local dates (YYYY-MM-DD) explicitly ticked done; the current day's tick is shown in the goal row. */
  checkIns: string[];
  /** Unit used by target and log amounts; deadline goals always use hours. */
  unit: string;
  /** Amount logged on the goal, one entry per day. */
  logs: TimeLog[];
  todos: Todo[];
  serverStats?: GoalServerStats;
}

/** A whole-year goal with an optional unit-based target or daily check-in. */
export interface YearlyGoal extends GoalBase {
  kind: 'yearly';
  year: number;
  /** Amount target for the year; null when only the daily streak counts (a check-in goal). */
  targetAmount: number | null;
}

/** A goal to finish by a date. It belongs to the year of its deadline and is done when every todo is done. */
export interface DeadlineGoal extends GoalBase {
  kind: 'deadline';
  /** Local date, YYYY-MM-DD */
  deadline: string;
}

export type Goal = YearlyGoal | DeadlineGoal;