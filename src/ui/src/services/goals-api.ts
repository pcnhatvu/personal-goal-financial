import type { Goal, GoalServerStats, TimeLog, Todo } from '../goals/types';
import { apiRequest, jsonBody } from './api';

export interface GoalsYearRange {
  firstYear: number;
  lastYear: number;
  currentYear: number;
  today: string;
}

export interface ApiGoal {
  id: number;
  kind: 'yearly' | 'deadline';
  year: number;
  title: string;
  startDate: string;
  daily: boolean;
  targetHours: number | null;
  deadline: string | null;
  loggedHours: number;
  todos: { id: number; text: string; done: boolean }[];
  todosDone: number;
  todosTotal: number;
  pace: { percent: number; pacePercent: number; diffHours: number; perDayNeeded: number; status: 'done' | 'not-started' | 'ahead' | 'on-track' | 'behind' | 'missed' } | null;
  due: { daysLeft: number; state: 'done' | 'upcoming' | 'due-today' | 'overdue' } | null;
  streak: { current: number; best: number; loggedToday: boolean } | null;
}

export interface ApiGoalSummary {
  year: number;
  isPartial: boolean;
  counts: { total: number; yearly: number; deadline: number; completed: number };
  hours: { logged: number; planned: number; percent: number | null };
  todos: { done: number; total: number };
  nextDeadline: { goalId: number; title: string; deadline: string; daysLeft: number; state: 'done' | 'upcoming' | 'due-today' | 'overdue' } | null;
  time: {
    yearly: ApiGoalTime;
    deadline: ApiGoalTime;
  };
}

export interface ApiGoalTime {
  goals: { goalId: number; title: string; colorIndex: number }[];
  months: {
    month: string;
    isFuture: boolean;
    total: number;
    byGoal: { goalId: number; hours: number }[];
  }[];
}

interface ApiTimeLog {
  id: number;
  loggedOn: string;
  hours: number;
}

export const getGoalsYears = () => apiRequest<GoalsYearRange>('/goals/years');
export const getGoals = (year: number) => apiRequest<ApiGoal[]>(`/goals?year=${year}`);
export const getGoalSummary = (year: number) => apiRequest<ApiGoalSummary>(`/goals/summaries/years/${year}`);
export const getGoalTimeLogs = async (id: string): Promise<TimeLog[]> =>
  (await apiRequest<ApiTimeLog[]>(`/goals/${id}/time-logs`)).map((log) => ({
    id: String(log.id),
    date: log.loggedOn,
    hours: log.hours,
  }));

export function mapGoal(goal: ApiGoal, today: string, logs: TimeLog[] = []): Goal {
  const serverStats: GoalServerStats = {
    loggedHours: goal.loggedHours,
    pace: goal.pace,
    due: goal.due,
    streak: goal.streak,
  };
  const todos: Todo[] = goal.todos.map((todo) => ({ id: String(todo.id), text: todo.text, done: todo.done }));
  if (goal.kind === 'yearly') {
    return {
      id: String(goal.id),
      kind: 'yearly',
      year: goal.year,
      title: goal.title,
      startDate: goal.startDate,
      daily: goal.daily,
      targetHours: goal.targetHours,
      checkIns: goal.streak?.loggedToday ? [today] : [],
      logs,
      todos,
      serverStats,
    };
  }
  if (!goal.deadline) throw new Error(`Deadline goal ${goal.id} has no deadline.`);
  return {
    id: String(goal.id),
    kind: 'deadline',
    title: goal.title,
    startDate: goal.startDate,
    daily: goal.daily,
    deadline: goal.deadline,
    logs,
    todos,
    serverStats,
  };
}

export const createGoal = (input: {
  kind: 'yearly' | 'deadline';
  year: number;
  title: string;
  daily: boolean;
  targetHours?: number;
  deadline?: string;
}) => apiRequest<ApiGoal>('/goals', { method: 'POST', ...jsonBody(input) });

export const updateGoal = (id: string, input: {
  title: string;
  daily: boolean;
  targetHours?: number;
  deadline?: string;
}) => apiRequest<ApiGoal>(`/goals/${id}`, { method: 'PUT', ...jsonBody(input) });

export const deleteGoal = (id: string) => apiRequest<void>(`/goals/${id}`, { method: 'DELETE' });

export const createTodo = (goalId: string, text: string) =>
  apiRequest<{ id: number; text: string; done: boolean }>(`/goals/${goalId}/todos`, {
    method: 'POST',
    ...jsonBody({ text }),
  });

export const updateTodo = (goalId: string, todoId: string, todo: Pick<Todo, 'text' | 'done'>) =>
  apiRequest<Todo>(`/goals/${goalId}/todos/${todoId}`, { method: 'PUT', ...jsonBody(todo) });

export const deleteTodo = (goalId: string, todoId: string) =>
  apiRequest<void>(`/goals/${goalId}/todos/${todoId}`, { method: 'DELETE' });

export const createTimeLog = (goalId: string, log: TimeLog) =>
  apiRequest<ApiTimeLog>(`/goals/${goalId}/time-logs`, {
    method: 'POST',
    ...jsonBody({ loggedOn: log.date, hours: log.hours }),
  });

export const deleteTimeLog = (goalId: string, logId: string) =>
  apiRequest<void>(`/goals/${goalId}/time-logs/${logId}`, { method: 'DELETE' });

export const setCheckIn = (goalId: string, date: string) =>
  apiRequest<ApiGoal>(`/goals/${goalId}/check-ins/${date}`, { method: 'PUT' });

export const deleteCheckIn = (goalId: string, date: string) =>
  apiRequest<ApiGoal>(`/goals/${goalId}/check-ins/${date}`, { method: 'DELETE' });
