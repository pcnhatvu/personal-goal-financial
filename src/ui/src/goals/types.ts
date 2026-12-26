export type GoalKind = 'yearly' | 'deadline';

export interface Todo {
  id: string;
  text: string;
  done: boolean;
}

/** Time spent on a whole-year goal on one day. */
export interface TimeLog {
  id: string;
  /** Local date, YYYY-MM-DD */
  date: string;
  hours: number;
}

export interface GoalServerStats {
  loggedHours: number;
  pace: {
    percent: number;
    pacePercent: number;
    diffHours: number;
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
  /** Done every day: shows the current and best streak of consecutive days with time logged. */
  daily: boolean;
  /** Time spent on the goal, one entry per day logged. */
  logs: TimeLog[];
  todos: Todo[];
  serverStats?: GoalServerStats;
}

/** A goal for the whole year, e.g. reading 365 hours in 2027, or meditating daily with no hour target. */
export interface YearlyGoal extends GoalBase {
  kind: 'yearly';
  year: number;
  /** Time budget for the year; null when only the daily streak counts (a check-in goal). */
  targetHours: number | null;
  /** Local dates (YYYY-MM-DD) ticked "done" on a check-in goal; its streak counts these instead of the time log. */
  checkIns: string[];
}

/** A goal to finish by a date. It belongs to the year of its deadline and is done when every todo is done. */
export interface DeadlineGoal extends GoalBase {
  kind: 'deadline';
  /** Local date, YYYY-MM-DD */
  deadline: string;
}

export type Goal = YearlyGoal | DeadlineGoal;