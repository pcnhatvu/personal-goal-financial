import { useState, type FormEvent, type ReactNode } from 'react';
import { Chevron } from '../../components/AppHeader';
import { formatDayHeading, formatLongDate } from '../../utils/dates';
import { GOAL_UNITS, type DeadlineGoal, type Goal, type TimeLog, type YearlyGoal } from '../types';
import { deadlineLabel, deadlineProgress, formatAmount, formatDays, goalYear, hasTarget, isCheckInGoal, streak, type Streak, loggedAmount, todoProgress, yearlyProgress, type PaceStatus } from '../utils';
import { CrossIcon, TodoAddForm, TodoList } from './TodoList';

interface Props {
  goal: Goal;
  today: string;
  open: boolean;
  onToggle: (goal: Goal) => void;
  onChange: (goal: Goal) => void;
  onRemove: (goal: Goal) => void;
}

/** Amount typed as "1.5" or "1,5". NaN when not a number. */
export const parseAmount = (raw: string): number => (raw.trim() ? Number(raw.trim().replace(',', '.')) : NaN);

/** One goal in the list: a summary row that expands to show its details. */
export function GoalCard({ goal, today, open, onToggle, onChange, onRemove }: Props) {
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm-remove'>('view');
  const year = goal.kind === 'yearly' ? goal.year : Number(goal.deadline.slice(0, 4));
  const detailsId = `goal-details-${goal.id}`;
  const summary = goal.kind === 'yearly' ? yearlySummary(goal, today) : deadlineSummary(goal, today);
  const streakInfo = streak(goal, today);
  const doneToday = goal.checkIns.includes(today) || goal.serverStats?.timeLoggedToday === true
    || goal.logs.some((log) => log.date === today && log.amount > 0);

  return (
    <li className={`goal-item${open ? ' is-open' : ''}`}>
      <h3 className={`goal-row-heading${open && mode === 'view' ? ' has-row-actions' : ''}`}>
        <button type="button" className="goal-row" aria-expanded={open} aria-controls={detailsId} onClick={() => onToggle(goal)}>
          <span className="goal-chevron"><Chevron dir="right" /></span>
          <span className="goal-row-main">
            <span className="goal-row-title">
              {goal.title}
              {goal.daily && <StreakBadge s={streakInfo} />}
            </span>
            <span className="goal-row-meta">
              <span className={summary.statusClass}>{summary.status}</span>
            </span>
          </span>
        </button>
        {open && mode === 'view' && (
          <div className="goal-row-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode('edit')}>Edit</button>
            <button type="button" className="btn btn-ghost btn-sm goal-remove" onClick={() => setMode('confirm-remove')}>Remove</button>
          </div>
        )}
        <span className="goal-row-bar">{summary.bar}</span>
        <label className="goal-row-check-in" title={today < goal.startDate || goalYear(goal) !== Number(today.slice(0, 4)) ? 'Check-ins are available during the goal year, from its start date.' : `Mark “${goal.title}” done today`}>
          <input
            type="checkbox"
            checked={doneToday}
            disabled={today < goal.startDate || goalYear(goal) !== Number(today.slice(0, 4))}
            aria-label={`Mark “${goal.title}” done today`}
            onChange={(e) => {
              const checkIns = e.target.checked
                ? [...goal.checkIns.filter((date) => date !== today), today]
                : goal.checkIns.filter((date) => date !== today);
              onChange({ ...goal, checkIns });
            }}
          />
          <span className="goal-row-check-in-label">Today</span>
        </label>
        <span className="goal-row-value">
          <span className={`goal-row-figure num ${summary.figureClass}`}>{summary.figure}</span>
          <span className="goal-row-sub num">{summary.sub}</span>
        </span>
      </h3>

      {open && (
        <div id={detailsId} className="goal-details">
          {mode === 'edit' ? (
            <EditGoalForm goal={goal} year={year} onSave={(g) => { onChange(g); setMode('view'); }} onCancel={() => setMode('view')} />
          ) : mode === 'confirm-remove' ? (
            <div className="confirm-row" role="alert">
              <span>Remove this goal, its time log and its todos?</span>
              <div className="goal-actions">
                <button type="button" className="btn btn-danger btn-sm" onClick={() => onRemove(goal)} autoFocus>Remove</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode('view')}>Cancel</button>
              </div>
            </div>
          ) : (
            goal.daily && (
              <div className="goal-details-head">
                <div className="goal-details-progress">
                  <p className="goal-details-dates">
                    <StreakDetail s={streakInfo} action={isCheckInGoal(goal) ? 'Tick “Done today”' : 'Mark done or log time today'} />
                  </p>
                </div>
              </div>
            )
          )}

          {isCheckInGoal(goal) ? (
            <CheckInToggle goal={goal} today={today} done={goal.checkIns.includes(today)} onChange={onChange} />
          ) : (
            <div className="goal-workspace">
              <div className="goal-workspace-entry">
                {today >= goal.startDate ? (
                  <LogTimeForm goal={goal} today={today} onLog={(log) => onChange({ ...goal, logs: [...goal.logs, log] })} />
                ) : (
                  <p className="field-hint">You can log {goal.unit === 'hours' ? 'time' : 'progress'} from {formatLongDate(goal.startDate)}.</p>
                )}
                <TodoAddForm goalId={goal.id} goalTitle={goal.title} todos={goal.todos} onChange={(todos) => onChange({ ...goal, todos })} />
                {goal.logs.length > 0 && (
                  <TimeLogList logs={goal.logs} unit={goal.unit} onRemove={(id) => onChange({ ...goal, logs: goal.logs.filter((l) => l.id !== id) })} />
                )}
              </div>
              <TodoList todos={goal.todos} onChange={(todos) => onChange({ ...goal, todos })} />
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/** "Done today" on a check-in goal; ticking it counts toward the streak, unticking takes it back. */
function CheckInToggle({ goal, today, done, onChange }: { goal: Goal; today: string; done: boolean; onChange: (goal: Goal) => void }) {
  if (goalYear(goal) !== Number(today.slice(0, 4))) {
    return <p className="field-hint">{goalYear(goal) < Number(today.slice(0, 4)) ? `${goalYear(goal)} is over.` : `You can tick it off from ${formatLongDate(goal.startDate)}.`}</p>;
  }
  if (today < goal.startDate) return <p className="field-hint">You can tick it off from {formatLongDate(goal.startDate)}.</p>;
  const toggle = (checked: boolean) =>
    onChange({ ...goal, checkIns: checked ? [...goal.checkIns.filter((d) => d !== today), today] : goal.checkIns.filter((d) => d !== today) });
  return (
    <label className={`check-in${done ? ' is-done' : ''}`}>
      <input type="checkbox" checked={done} onChange={(e) => toggle(e.target.checked)} />
      <span>
        <span className="check-in-label">Done today</span>
        <span className="check-in-hint">{done ? 'Counted towards your streak.' : `Tick it once you have done “${goal.title}” today.`}</span>
      </span>
    </label>
  );
}

function FlameIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.5c.4 2.2 3.5 3.9 3.5 7.3A3.5 3.5 0 0 1 8 12.3a3.5 3.5 0 0 1-3.5-3.5c0-1.4.6-2.4 1.4-3.2.1 1 .6 1.7 1.3 2C7.4 5.6 7.4 3.4 8 1.5z" fill="currentColor" />
    </svg>
  );
}

/** Current streak next to a daily goal's title; dimmed while today still needs marking or logging. */
function StreakBadge({ s }: { s: Streak }) {
  const state = s.current === 0 ? 'is-broken' : s.loggedToday ? 'is-lit' : 'is-pending';
  return (
    <span className={`streak-badge num ${state}`} title={`Best streak: ${formatDays(s.best)}`}>
      <FlameIcon />
      {formatDays(s.current)}
      <span className="visually-hidden"> streak, best {formatDays(s.best)}</span>
    </span>
  );
}

function StreakDetail({ s, action }: { s: Streak; action: string }) {
  return (
    <>
      <br />
      Daily · Streak <strong className="num">{formatDays(s.current)}</strong> · Best <strong className="num">{formatDays(s.best)}</strong>
      {s.current > 0 && !s.loggedToday && <> · {action} to keep the streak</>}
      {s.current === 0 && s.best > 0 && <> · {action} to start a new streak</>}
    </>
  );
}
interface Summary {
  status: ReactNode;
  statusClass: string;
  bar: ReactNode;
  figure: ReactNode;
  figureClass: string;
  sub: ReactNode;
}

const STATUS_CLASS: Record<PaceStatus, string> = {
  done: 'is-good',
  ahead: 'is-good',
  'on-track': '',
  behind: 'is-bad',
  missed: 'is-muted',
  'not-started': 'is-muted',
};

function yearlySummary(goal: YearlyGoal, today: string): Summary {
  if (!hasTarget(goal)) return untargetedSummary(goal, today);
  const p = yearlyProgress(goal, today);
  const perDay = p.perDayNeeded > 0 ? `${formatAmount(p.perDayNeeded, goal.unit)}/day to finish` : null;
  let status: ReactNode;
  switch (p.status) {
    case 'done': status = 'Target reached'; break;
    case 'ahead': status = <>Ahead by {formatAmount(p.diff, goal.unit)}{perDay && ` · ${perDay}`}</>; break;
    case 'on-track': status = <>On pace{perDay && ` · ${perDay}`}</>; break;
    case 'behind': status = <>Behind pace by {formatAmount(-p.diff, goal.unit)} · {perDay}</>; break;
    case 'missed': status = `Finished at ${p.percent.toFixed(0)}% of the target`; break;
    case 'not-started': status = `${formatAmount(p.perDayNeeded, goal.unit)}/day keeps you on pace`; break;
  }
  const showPace = p.status !== 'done' && p.status !== 'missed' && p.status !== 'not-started';

  return {
    status,
    statusClass: STATUS_CLASS[p.status],
    bar: (
      <span
        className="goal-bar"
        role="progressbar"
        aria-label={`Amount logged for ${goal.title}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.round(p.percent))}
        aria-valuetext={`${formatAmount(p.logged, goal.unit)} of ${formatAmount(goal.targetAmount, goal.unit)}`}
      >
        <span className={`goal-fill${p.status === 'behind' ? ' is-behind' : ''}`} style={{ width: `${Math.min(100, p.percent)}%` }} />
        {showPace && <span className="goal-pace" style={{ left: `${p.pacePercent}%` }} title="Where you should be today" />}
      </span>
    ),
    figure: `${p.percent.toFixed(0)}%`,
    figureClass: p.status === 'done' ? 'goal-done' : '',
    sub: `${formatAmount(p.logged, goal.unit)} of ${formatAmount(goal.targetAmount, goal.unit)}`,
  };
}

/** A check-in goal: days ticked done this year and the best streak. */
function untargetedSummary(goal: YearlyGoal, today: string): Summary {
  const s = goal.daily ? streak(goal, today) : null;
  const checkInTotal = goal.serverStats ? s?.current ?? 0 : goal.checkIns.length;
  return {
    status: s ? `Best streak ${formatDays(s.best)}` : 'No unit target',
    statusClass: 'is-muted',
    bar: null,
    figure: formatDays(checkInTotal),
    figureClass: s?.loggedToday ? 'goal-done' : '',
    sub: goal.serverStats ? 'current streak' : s?.loggedToday ? 'done, incl. today' : 'done this year',
  };
}

function deadlineSummary(goal: DeadlineGoal, today: string): Summary {
  const { daysLeft, state } = deadlineProgress(goal, today);
  const todos = todoProgress(goal.todos);
  return {
    status: state === 'done' ? 'Completed' : `Due ${formatDayHeading(goal.deadline)}`,
    statusClass: state === 'done' ? 'is-good' : '',
    bar: (
      <span
        className="goal-bar"
        role="progressbar"
        aria-label={`Todos done for ${goal.title}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(todos.percent)}
        aria-valuetext={`${todos.done} of ${todos.total} todos done`}
      >
        <span className={`goal-fill${state === 'overdue' ? ' is-behind' : ''}`} style={{ width: `${todos.percent}%` }} />
      </span>
    ),
    figure: deadlineLabel(daysLeft, state),
    figureClass: state === 'done' ? 'goal-done' : state === 'overdue' ? 'is-negative' : state === 'due-today' ? 'is-warning' : '',
    sub: `${todos.total ? `${todos.done} of ${todos.total} todos` : 'No todos'} · ${formatAmount(loggedAmount(goal), goal.unit)}`,
  };
}

function LogTimeForm({ goal, today, onLog }: { goal: Goal; today: string; onLog: (log: TimeLog) => void }) {
  const year = goalYear(goal);
  const maxDate = year === Number(today.slice(0, 4)) ? today : `${year}-12-31`;
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(maxDate);
  const [error, setError] = useState<string | null>(null);
  const amountId = `log-amount-${goal.id}`;
  const dateId = `log-date-${goal.id}`;
  const errorId = `log-error-${goal.id}`;

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!(value > 0 && value <= (goal.unit === 'hours' ? 24 : 999999.99))) {
      return setError(goal.unit === 'hours' ? 'Enter between 0.25 and 24 hours.' : 'Enter an amount greater than 0 and no more than 999,999.99.');
    }
    if (Math.round(value * 100) / 100 !== value) return setError('Enter no more than 2 decimal places.');
    if (goal.unit === 'hours' && Math.round(value * 4) / 4 !== value) return setError('Hours must be logged in quarter-hour steps.');
    if (!date || date < goal.startDate || date > maxDate) return setError(`Pick a date from ${formatDayHeading(goal.startDate)} up to today.`);
    onLog({ id: crypto.randomUUID(), date, amount: value });
    setAmount('');
    setError(null);
  }

  return (
    <form className="log-form" onSubmit={submit} noValidate aria-label={`Log progress for ${goal.title}`}>
      <div className="field">
        <label htmlFor={amountId}>{goal.unit === 'hours' ? 'Hours' : `Amount (${goal.unit})`}</label>
        <input
          id={amountId}
          className="input input-sm num"
          inputMode="decimal"
          autoComplete="off"
          placeholder={goal.unit === 'hours' ? '1.5' : 'e.g. 5'}
          value={amount}
          onChange={(e) => { setAmount(e.target.value); setError(null); }}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
        />
      </div>
      <div className="field">
        <label htmlFor={dateId}>Date</label>
        <input id={dateId} type="date" className="input input-sm" value={date} min={goal.startDate} max={maxDate} onChange={(e) => setDate(e.target.value)} />
      </div>
      <button type="submit" className="btn btn-secondary btn-sm">{goal.unit === 'hours' ? 'Log time' : 'Log amount'}</button>
      {error && <p id={errorId} className="form-msg is-error log-error">{error}</p>}
    </form>
  );
}

const LOG_PREVIEW = 10;

function TimeLogList({ logs, unit, onRemove }: { logs: TimeLog[]; unit: string; onRemove: (id: string) => void }) {
  const recent = [...logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, LOG_PREVIEW);
  return (
    <details className="goal-logs">
      <summary>{unit === 'hours' ? 'Time log' : 'Progress log'} · {logs.length} {logs.length === 1 ? 'entry' : 'entries'}</summary>
      <ul>
        {recent.map((l) => (
          <li key={l.id} className="goal-log">
            <span>{formatDayHeading(l.date)}</span>
            <span className="num">{formatAmount(l.amount, unit)}</span>
            <button type="button" className="icon-btn icon-btn-quiet" onClick={() => onRemove(l.id)} aria-label={`Remove ${formatAmount(l.amount, unit)} on ${formatDayHeading(l.date)}`}>
              <CrossIcon />
            </button>
          </li>
        ))}
      </ul>
      {logs.length > LOG_PREVIEW && <p className="field-hint">Showing the latest {LOG_PREVIEW}.</p>}
    </details>
  );
}

function EditGoalForm({ goal, year, onSave, onCancel }: { goal: Goal; year: number; onSave: (g: Goal) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(goal.title);
  const [daily, setDaily] = useState(goal.daily);
  const [target, setTarget] = useState(goal.kind === 'yearly' && goal.targetAmount !== null ? String(goal.targetAmount) : '');
  const [unit, setUnit] = useState(goal.unit);
  const [deadline, setDeadline] = useState(goal.kind === 'deadline' ? goal.deadline : '');
  const [error, setError] = useState<string | null>(null);
  const id = (f: string) => `edit-${f}-${goal.id}`;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError('Give the goal a title.');
    if (goal.kind === 'yearly') {
      const amount = target.trim() ? parseAmount(target) : null;
      if (amount !== null && !(amount >= 0.01 && amount <= 9999999999.99)) return setError('Enter a target between 0.01 and 9,999,999,999.99, or leave it empty.');
      if (amount !== null && Math.round(amount * 100) / 100 !== amount) return setError('Enter a target with no more than 2 decimal places.');
      if (amount === null && !daily) return setError('Without a target, tick “Do it daily” so the goal tracks a day streak.');
      onSave({ ...goal, title: title.trim(), daily, targetAmount: amount, unit });
    } else {
      if (!deadline || !deadline.startsWith(`${year}-`) || deadline < goal.startDate) {
        return setError(`Pick a deadline from ${formatDayHeading(goal.startDate)} to 31 Dec ${year}.`);
      }
      onSave({ ...goal, title: title.trim(), daily, deadline });
    }
  }

  return (
    <form className="goal-edit" onSubmit={submit} noValidate aria-label={`Edit goal “${goal.title}”`}>
      <div className="field">
        <label htmlFor={id('title')}>Title</label>
        <input id={id('title')} className="input input-sm" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </div>
      {goal.kind === 'yearly' ? (
        <div className="field">
          <span className="field-label">Target in {year} <span className="field-optional">(optional)</span></span>
          <div className="goal-target-fields">
            <input id={id('target')} className="input input-sm num" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} aria-label={`Target amount in ${year}`} />
            <select id={id('unit')} className="input input-sm" value={unit} onChange={(e) => setUnit(e.target.value)} aria-label="Target unit">
              {!GOAL_UNITS.some((goalUnit) => goalUnit === unit) && <option value={unit}>{unit} (current)</option>}
              {GOAL_UNITS.map((goalUnit) => <option key={goalUnit} value={goalUnit}>{goalUnit}</option>)}
            </select>
          </div>
        </div>
      ) : (
        <div className="field">
          <label htmlFor={id('deadline')}>Deadline</label>
          <input id={id('deadline')} type="date" className="input input-sm" value={deadline} min={goal.startDate} max={`${year}-12-31`} onChange={(e) => setDeadline(e.target.value)} />
        </div>
      )}
      <label className="daily-check">
        <input type="checkbox" checked={daily} onChange={(e) => setDaily(e.target.checked)} />
        <span>Do it daily <span className="daily-check-hint">· {goal.kind === 'yearly' && !target.trim() ? 'required without a target' : 'track a day streak'}</span></span>
      </label>
      <div className="goal-actions">
        <button type="submit" className="btn btn-secondary btn-sm">Save</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel</button>
        {error && <p className="form-msg is-error">{error}</p>}
      </div>
    </form>
  );
}
