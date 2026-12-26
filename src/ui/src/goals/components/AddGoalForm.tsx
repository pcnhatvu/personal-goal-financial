import { useState, type FormEvent } from 'react';
import { formatLongDate, parseISODate, toISODate } from '../../utils/dates';
import type { Goal, GoalKind } from '../types';
import { newGoalStartDate } from '../utils';
import { parseHours } from './GoalCard';

interface Props {
  year: number;
  today: string;
  onAdd: (goal: Goal) => void;
}

function defaultDeadline(year: number, today: string): string {
  if (year !== Number(today.slice(0, 4))) return `${year}-06-30`;
  const d = parseISODate(today);
  d.setDate(d.getDate() + 30);
  const iso = toISODate(d);
  return iso.startsWith(`${year}-`) ? iso : `${year}-12-31`;
}

/** Remount with a year key so the deadline range follows the selected year. */
export function AddGoalForm({ year, today, onAdd }: Props) {
  const [kind, setKind] = useState<GoalKind>('yearly');
  const [title, setTitle] = useState('');
  const [hours, setHours] = useState('');
  const [daily, setDaily] = useState(false);
  const [deadline, setDeadline] = useState(() => defaultDeadline(year, today));
  const [error, setError] = useState<{ field: 'title' | 'target' | 'daily'; message: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const startDate = newGoalStartDate(year, today);
  const startsToday = startDate === today;

  function submit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    const name = title.trim();
    if (!name) return setError({ field: 'title', message: 'Give the goal a title.' });
    const id = crypto.randomUUID();
    if (kind === 'yearly') {
      const h = hours.trim() ? parseHours(hours) : null;
      if (h !== null && !(h >= 1 && h <= 8784)) return setError({ field: 'target', message: 'Enter a target between 1 and 8,784 hours, or leave it empty.' });
      if (h === null && !daily) return setError({ field: 'daily', message: 'Without hours, tick “Do it daily” so the goal tracks a day streak.' });
      onAdd({ id, kind, year, title: name, startDate, daily, targetHours: h === null ? null : Math.round(h), checkIns: [], logs: [], todos: [] });
    } else {
      if (!deadline || !deadline.startsWith(`${year}-`) || deadline < startDate) {
        return setError({ field: 'target', message: startsToday ? `Pick a deadline from today to 31 Dec ${year}.` : `Pick a deadline in ${year}.` });
      }
      onAdd({ id, kind, deadline, title: name, startDate, daily, logs: [], todos: [] });
    }
    setError(null);
    setTitle('');
    setHours('');
    setDaily(false);
    setMsg(`Added “${name}”. It is open in the list below, ${kind === 'yearly' && !hours.trim() ? 'ready to tick off today' : 'ready for todos'}.`);
  }

  const describedBy = (field: 'title' | 'target' | 'daily') => (error?.field === field ? 'add-goal-error' : undefined);

  return (
    <div id="add-goal-panel" className="goal-details add-goal-details">
      <p className="goal-details-dates">
        A whole-year goal can have an hour target, or none to just tick it off each day; a deadline goal is done when all its todos are ticked.{' '}
        {startsToday ? 'New goals start today, so the pace counts from today.' : `New goals start on ${formatLongDate(startDate)}.`}
      </p>
      <form className="add-goal-bar" onSubmit={submit} noValidate>
        <fieldset className="field add-goal-kind">
          <legend>Type</legend>
          <div className="chips">
            {(['yearly', 'deadline'] as const).map((k) => (
              <label key={k} className="chip">
                <input type="radio" name="goal-kind" value={k} checked={kind === k} onChange={() => { setKind(k); setError(null); }} />
                {k === 'yearly' ? 'Whole year' : 'With deadline'}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field add-goal-name">
          <label htmlFor="goal-title">Title</label>
          <input
            id="goal-title"
            className="input"
            placeholder={kind === 'yearly' ? 'e.g. Read books' : 'e.g. Get an AWS certificate'}
            maxLength={100}
            value={title}
            onChange={(e) => { setTitle(e.target.value); setError(null); }}
            aria-invalid={error?.field === 'title'}
            aria-describedby={describedBy('title')}
          />
        </div>
        {kind === 'yearly' ? (
          <div className="field add-goal-target">
            <label htmlFor="goal-hours">Hours in {year} <span className="field-optional">(optional)</span></label>
            <input
              id="goal-hours"
              className="input num"
              inputMode="numeric"
              autoComplete="off"
              placeholder="e.g. 365, or empty"
              value={hours}
              onChange={(e) => { setHours(e.target.value); setError(null); }}
              aria-invalid={error?.field === 'target'}
              aria-describedby={describedBy('target')}
            />
          </div>
        ) : (
          <div className="field add-goal-target">
            <label htmlFor="goal-deadline">Deadline</label>
            <input
              id="goal-deadline"
              type="date"
              className="input"
              value={deadline}
              min={startDate}
              max={`${year}-12-31`}
              onChange={(e) => { setDeadline(e.target.value); setError(null); }}
              aria-invalid={error?.field === 'target'}
              aria-describedby={describedBy('target')}
            />
          </div>
        )}
        <label className="daily-check add-goal-daily">
          <input
            type="checkbox"
            checked={daily}
            onChange={(e) => { setDaily(e.target.checked); setError(null); }}
            aria-invalid={error?.field === 'daily'}
            aria-describedby={describedBy('daily')}
          />
          <span>Do it daily <span className="daily-check-hint">· {kind === 'yearly' && !hours.trim() ? 'required without hours' : 'track a day streak'}</span></span>
        </label>
        <button type="submit" className="btn btn-primary add-goal-submit">Add goal</button>
        <p className="form-msg add-goal-msg" aria-live="polite">
          {error ? <span id="add-goal-error" className="is-error">{error.message}</span> : msg && <span className="is-success">{msg}</span>}
        </p>
      </form>
    </div>
  );
}