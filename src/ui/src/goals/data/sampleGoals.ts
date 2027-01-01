import { parseISODate, toISODate } from '../../utils/dates';
import type { Goal, TimeLog, Todo } from '../types';

// Deterministic PRNG so the sample data is stable between reloads.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let seq = 0;
const todos = (items: [string, boolean][]): Todo[] => items.map(([text, done]) => ({ id: `t${seq++}`, text, done }));

/** Logs on random days from `start` to `until` (same year): `chance` per day, 0.5 to `maxAmount` in quarter units. */
function logs(start: string, until: Date, chance: number, maxAmount: number, seed: number): TimeLog[] {
  const rand = mulberry32(seed);
  const items: TimeLog[] = [];
  const year = Number(start.slice(0, 4));
  for (const d = parseISODate(start); d <= until && d.getFullYear() === year; d.setDate(d.getDate() + 1)) {
    if (rand() < chance) {
      items.push({ id: `l${seq++}`, date: toISODate(d), amount: 0.5 + Math.round(rand() * (maxAmount - 0.5) * 4) / 4 });
    }
  }
  return items;
}

/**
 * Sample goals for last year (finished), this year (in progress) and next year (planned).
 * Used as the Goals page's offline fallback when the API or database is unavailable.
 */
export function generateSampleGoals(now: Date): Goal[] {
  const y = now.getFullYear();
  const lastYearEnd = new Date(y - 1, 11, 31);
  return [
    { id: 'g1', daily: true, kind: 'yearly', year: y - 1, title: 'Read books', startDate: `${y - 1}-01-01`, targetAmount: 300, unit: 'hours', checkIns: [], logs: logs(`${y - 1}-01-01`, lastYearEnd, 0.85, 1.5, 11),
      todos: todos([['Read 12 books', true], ['Keep a reading journal', true]]) },
    { id: 'g2', daily: false, kind: 'deadline', unit: 'hours', deadline: `${y - 1}-08-30`, title: 'Get a driving licence', startDate: `${y - 1}-03-01`, checkIns: [], logs: logs(`${y - 1}-03-01`, new Date(y - 1, 7, 30), 0.3, 2, 12),
      todos: todos([['Sign up for a driving school', true], ['Pass the theory test', true], ['Pass the road test', true]]) },

    { id: 'g3', daily: true, kind: 'yearly', year: y, title: 'Read books', startDate: `${y}-01-01`, targetAmount: 365, unit: 'hours', checkIns: [], logs: logs(`${y}-01-01`, now, 0.8, 2, 21),
      todos: todos([['Finish “Atomic Habits”', true], ['Read 2 Vietnamese novels', true], ['Write a short review of each book', false]]) },
    { id: 'g4', daily: false, kind: 'yearly', year: y, title: 'Exercise', startDate: `${y}-01-01`, targetAmount: 200, unit: 'hours', checkIns: [], logs: logs(`${y}-01-01`, now, 0.35, 1.5, 22),
      todos: todos([['Run a 10K', true], ['Join a gym', true], ['Learn to swim', false]]) },
    { id: 'g5', daily: true, kind: 'yearly', year: y, title: 'Learn English', startDate: `${y}-03-01`, targetAmount: 120, unit: 'hours', checkIns: [], logs: logs(`${y}-03-01`, now, 0.5, 1.25, 23),
      todos: todos([['Take an IELTS mock test', true], ['Watch one film a week without subtitles', true]]) },
    { id: 'g13', daily: true, kind: 'yearly', year: y, title: 'Meditate', startDate: `${y}-05-01`, targetAmount: null, unit: 'hours', checkIns: logs(`${y}-05-01`, now, 0.9, 0.5, 29).map((l) => l.date), logs: [],
      todos: [] },
    { id: 'g6', daily: true, kind: 'deadline', unit: 'hours', deadline: `${y}-12-31`, title: 'AWS Solutions Architect certificate', startDate: `${y}-06-01`, checkIns: [], logs: logs(`${y}-06-01`, now, 0.45, 2, 26),
      todos: todos([['Buy the course', true], ['Finish all video lessons', true], ['Do 3 practice exams', true],
        ['Review weak areas', true], ['Book the exam', false], ['Pass the exam', false]]) },
    { id: 'g7', daily: false, kind: 'deadline', unit: 'hours', deadline: `${y}-12-20`, title: 'Build the personal finance app', startDate: `${y}-09-01`, checkIns: [], logs: logs(`${y}-09-01`, now, 0.6, 3, 27),
      todos: todos([['Design the UI', true], ['Design the database', true], ['Build the API', true], ['Connect the UI to the API', false]]) },
    { id: 'g8', daily: false, kind: 'deadline', unit: 'hours', deadline: `${y}-10-15`, title: 'Renovate the kitchen', startDate: `${y}-07-01`, checkIns: [], logs: logs(`${y}-07-01`, new Date(y, 9, 15), 0.25, 4, 28),
      todos: todos([['Get 3 quotes', true], ['Choose the cabinets', true], ['Finish the work', true]]) },

    { id: 'g9', daily: true, kind: 'yearly', year: y + 1, title: 'Read books', startDate: `${y + 1}-01-01`, targetAmount: 365, unit: 'hours', checkIns: [], logs: [],
      todos: todos([['Pick 12 books for the year', false]]) },
    { id: 'g10', daily: false, kind: 'yearly', year: y + 1, title: 'Exercise', startDate: `${y + 1}-01-01`, targetAmount: 250, unit: 'hours', checkIns: [], logs: [],
      todos: todos([['Run a half marathon', false], ['Swim 1 km without stopping', false]]) },
    { id: 'g11', daily: false, kind: 'deadline', unit: 'hours', deadline: `${y + 1}-02-10`, title: 'Plan the Tết holiday', startDate: `${y + 1}-01-01`, checkIns: [], logs: [],
      todos: todos([['Choose where to go', true], ['Book flights', false], ['Book the hotel', false]]) },
    { id: 'g12', daily: false, kind: 'deadline', unit: 'hours', deadline: `${y + 1}-03-31`, title: 'Track every expense for 3 months', startDate: `${y + 1}-01-01`, checkIns: [], logs: [],
      todos: todos([['Log January', false], ['Log February', false], ['Log March', false]]) },
  ];
}