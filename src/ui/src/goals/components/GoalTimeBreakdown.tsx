import { useState } from 'react';
import type { ApiGoalTime } from '../../services/goals-api';
import type { Goal } from '../types';
import { formatAmount } from '../utils';

interface Props {
  year: number;
  today: string;
  goals: Goal[];
  apiTime?: ApiGoalTime;
  id: string;
  title: string;
  description: string;
  emptyText: string;
}

const SERIES = ['var(--cat-invest)', 'var(--cat-eat)', 'var(--cat-move)', 'var(--cat-mandatory)', 'var(--cat-incurred)', 'var(--cat-others)'];
const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2000, m, 1));
const shortMonth = new Intl.DateTimeFormat('en-US', { month: 'short' });
const longMonth = new Intl.DateTimeFormat('en-US', { month: 'long' });

function defaultMonth(year: number, today: string): number {
  const thisYear = Number(today.slice(0, 4));
  if (year === thisYear) return Number(today.slice(5, 7)) - 1;
  return year < thisYear ? 11 : 0;
}

/** Monthly amounts logged toward each goal, without combining unrelated units. */
export function GoalTimeBreakdown({ year, today, goals, apiTime, id, title, description, emptyText }: Props) {
  const [month, setMonth] = useState(() => defaultMonth(year, today));
  const isCurrentYear = year === Number(today.slice(0, 4));
  const entries = apiTime
    ? apiTime.goals.map((goal) => ({
        id: String(goal.goalId),
        title: goal.title,
        unit: goal.unit,
        colorIndex: goal.colorIndex,
      }))
    : goals.map((goal, colorIndex) => ({ id: goal.id, title: goal.title, unit: goal.unit, colorIndex }));
  const monthlyAmounts = apiTime
    ? apiTime.months.map((monthData) => monthData.byGoal)
    : MONTHS.map((_, monthIndex) => goals.flatMap((goal) => {
        const amount = goal.logs
          .filter((log) => log.date.startsWith(`${year}-`) && Number(log.date.slice(5, 7)) === monthIndex + 1)
          .reduce((sum, log) => sum + log.amount, 0);
        return amount > 0 ? [{ goalId: goal.id, amount }] : [];
      }));
  const selectedAmounts = monthlyAmounts[month] ?? [];
  const loggedGoals = selectedAmounts.length;
  const monthName = `${longMonth.format(MONTHS[month])} ${year}`;

  return (
    <section className="card breakdown time-breakdown" aria-labelledby={`${id}-title`}>
      <div className="card-head">
        <div>
          <h2 id={`${id}-title`} className="card-title">{title}</h2>
          <p className="card-sub">{description}</p>
        </div>
      </div>

      <div className="month-strip month-picker" role="group" aria-label={`${title}: select a month in ${year}`}>
        {MONTHS.map((date, monthIndex) => {
          const future = isCurrentYear && monthIndex > Number(today.slice(5, 7)) - 1;
          const count = monthlyAmounts[monthIndex]?.length ?? 0;
          return (
            <button
              key={monthIndex}
              type="button"
              className={`month-picker-button${monthIndex === month ? ' is-active' : ''}`}
              aria-pressed={monthIndex === month}
              aria-label={`${longMonth.format(date)}${future ? ', future month' : `, ${count} goals with entries`}`}
              onClick={() => setMonth(monthIndex)}
            >
              <span>{shortMonth.format(date)}</span>
              <span className="month-picker-count num">{future ? '—' : count}</span>
            </button>
          );
        })}
      </div>

      {loggedGoals === 0 ? (
        <p className="todos-empty">{entries.length === 0 ? emptyText : `No amounts logged in ${monthName}.`}</p>
      ) : (
        <ul className="goal-month-list" aria-label={`${title} in ${monthName}`}>
          {selectedAmounts.map((entry) => {
            const goal = entries.find((item) => item.id === String(entry.goalId));
            if (!goal) return null;
            return (
              <li key={goal.id} className="goal-month-row">
                <span className="goal-month-name">
                  <span className="dot" style={{ background: SERIES[goal.colorIndex % SERIES.length] }} aria-hidden="true" />
                  {goal.title}
                </span>
                <span className="goal-month-amount num">{formatAmount(entry.amount, goal.unit)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
