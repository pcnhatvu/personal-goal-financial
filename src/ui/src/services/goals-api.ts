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
  targetAmount: number | null;
  unit: string;
  deadline: string | null;
  loggedAmount: number;
  todos: { id: number; text: string; done: boolean }[];
  todosDone: number;
  todosTotal: number;
  pace: { percent: number; pacePercent: number; diffAmount: number; perDayNeeded: number; status: 'done' | 'not-started' | 'ahead' | 'on-track' | 'behind' | 'missed' } | null;
  due: { daysLeft: number; state: 'done' | 'upcoming' | 'due-today' | 'overdue' } | null;
  streak: { current: number; best: number; loggedToday: boolean } | null;
  checkedInToday: boolean;
  timeLoggedToday: boolean;
}

export interface ApiGoalSummary {
  year: number;
  isPartial: boolean;
  counts: { total: number; yearly: number; deadline: number; completed: number };
  todos: { done: number; total: number };
  nextDeadline: { goalId: number; title: string; deadline: string; daysLeft: number; state: 'done' | 'upcoming' | 'due-today' | 'overdue' } | null;
  time: ApiGoalTime;
}

export interface ApiGoalTime {
  goals: { goalId: number; title: string; unit: string; colorIndex: number }[];
  months: {
    month: string;
    isFuture: boolean;
    byGoal: { goalId: number; amount: number }[];
  }[];
}

interface ApiTimeLog {
  id: number;
  loggedOn: string;
  amount: number;
}

export const getGoalsYears = () => apiRequest<GoalsYearRange>('/goals/years');
export const getGoals = (year: number) => apiRequest<ApiGoal[]>(`/goals?year=${year}`);
export const getGoalSummary = (year: number) => apiRequest<ApiGoalSummary>(`/goals/summaries/years/${year}`);
export const getGoalTimeLogs = async (id: string): Promise<TimeLog[]> =>
  (await apiRequest<ApiTimeLog[]>(`/goals/${id}/time-logs`)).map((log) => ({
    id: String(log.id),
    date: log.loggedOn,
    amount: log.amount,
  }));

export function mapGoal(goal: ApiGoal, today: string, logs: TimeLog[] = []): Goal {
  const serverStats: GoalServerStats = {
    loggedAmount: goal.loggedAmount,
    timeLoggedToday: goal.timeLoggedToday,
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
      targetAmount: goal.targetAmount,
      unit: goal.unit,
      logs,
      checkIns: goal.checkedInToday ? [today] : [],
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
    unit: goal.unit,
    deadline: goal.deadline,
    checkIns: goal.checkedInToday ? [today] : [],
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
  targetAmount?: number;
  unit?: string;
  deadline?: string;
}) => apiRequest<ApiGoal>('/goals', { method: 'POST', ...jsonBody(input) });

export const updateGoal = (id: string, input: {
  title: string;
  daily: boolean;
  targetAmount?: number;
  unit?: string;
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
    ...jsonBody({ loggedOn: log.date, amount: log.amount }),
  });

export const deleteTimeLog = (goalId: string, logId: string) =>
  apiRequest<void>(`/goals/${goalId}/time-logs/${logId}`, { method: 'DELETE' });

export const setCheckIn = (goalId: string, date: string) =>
  apiRequest<ApiGoal>(`/goals/${goalId}/check-ins/${date}`, { method: 'PUT' });

export const deleteCheckIn = (goalId: string, date: string) =>
  apiRequest<ApiGoal>(`/goals/${goalId}/check-ins/${date}`, { method: 'DELETE' });
