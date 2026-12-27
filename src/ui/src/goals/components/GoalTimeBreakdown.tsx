import { useState } from 'react';
import type { ApiGoalTime } from '../../services/goals-api';
import type { Goal } from '../types';
import { formatHours } from '../utils';

interface Props {
  year: number;
  today: string;
  goals: Goal[];
  apiTime?: { yearly: ApiGoalTime; deadline: ApiGoalTime };
  /** Prefix for element ids, unique per panel. */
  id: string;
  title: string;
  description: string;
  emptyText: string;
}

const RADIUS = 15.9155; // circumference = 100, so dash lengths are percentages
const SERIES = ['var(--cat-invest)', 'var(--cat-eat)', 'var(--cat-move)', 'var(--cat-mandatory)', 'var(--cat-incurred)', 'var(--cat-others)'];
const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2000, m, 1));
const shortMonth = new Intl.DateTimeFormat('en-US', { month: 'short' });
const longMonth = new Intl.DateTimeFormat('en-US', { month: 'long' });

function defaultMonth(year: number, today: string): number {
  const thisYear = Number(today.slice(0, 4));
  if (year === thisYear) return Number(today.slice(5, 7)) - 1;
  return year < thisYear ? 11 : 0;
}

/** Hours logged on each goal per month, like the finance "By category" panel. */
export function GoalTimeBreakdown({ year, today, goals, apiTime, id, title, description, emptyText }: Props) {
  const [month, setMonth] = useState(() => defaultMonth(year, today));
  const lastMonth = defaultMonth(year, today);
  const isCurrentYear = year === Number(today.slice(0, 4));

  // hours[goalIndex][month]
  const apiGoals = apiTime ? [...apiTime.deadline.goals, ...apiTime.yearly.goals] : [];
  const apiMonths = apiTime
    ? apiTime.deadline.months.map((month, index) => ({
        ...month,
        byGoal: [...month.byGoal, ...apiTime.yearly.months[index].byGoal],
      }))
    : [];
  const entries = apiTime
    ? apiGoals.map((g, colorIndex) => ({ id: String(g.goalId), title: g.title, colorIndex }))
    : goals.map((g, colorIndex) => ({ id: g.id, title: g.title, colorIndex }));
  const hours = apiTime
    ? entries.map((goal) => apiMonths.map((monthData) =>
        monthData.byGoal.find((item) => String(item.goalId) === goal.id)?.hours ?? 0))
    : goals.map((g) => {
        const perMonth = new Array<number>(12).fill(0);
        for (const log of g.logs) if (log.date.startsWith(`${year}-`)) perMonth[Number(log.date.slice(5, 7)) - 1] += log.hours;
        return perMonth;
      });
  const monthTotals = MONTHS.map((_, m) => hours.reduce((acc, h) => acc + h[m], 0));
  const maxMonth = Math.max(...monthTotals, 1);
  const total = monthTotals[month];
  const monthName = `${longMonth.format(MONTHS[month])} ${year}`;
  let offset = 0;

  return (
    <section className="card breakdown time-breakdown" aria-labelledby={`${id}-title`}>
      <div className="card-head">
        <div>
          <h2 id={`${id}-title`} className="card-title">{title}</h2>
          <p className="card-sub">{description}</p>
        </div>
      </div>

      <div className="month-strip" role="group" aria-label={`${title}: hours logged per month in ${year}`}>
        {MONTHS.map((d, m) => {
          const future = isCurrentYear && m > lastMonth;
          return (
            <button
              key={m}
              type="button"
              className={`month-bar${m === month ? ' is-active' : ''}`}
              aria-pressed={m === month}
              aria-label={`${longMonth.format(d)}: ${formatHours(monthTotals[m])}`}
              onClick={() => setMonth(m)}
            >
              <span className="month-bar-value num">{monthTotals[m] > 0 ? Math.round(monthTotals[m]) : future ? '' : '0'}</span>
              <span className="month-bar-track" aria-hidden="true">
                <span style={{ height: `${(monthTotals[m] / maxMonth) * 100}%` }} />
              </span>
              <span className="month-bar-label">{shortMonth.format(d)}</span>
            </button>
          );
        })}
      </div>

      <div className="breakdown-body">
        <div className="donut">
          <svg viewBox="0 0 42 42" role="img" aria-label={`Share of time by goal in ${monthName}`}>
            <circle cx="21" cy="21" r={RADIUS} fill="none" stroke="var(--surface-sunken)" strokeWidth="5" />
            {total > 0 &&
              entries.map((g, i) => {
                const pct = (hours[i][month] / total) * 100;
                const seg = (
                  <circle
                    key={g.id}
                    cx="21"
                    cy="21"
                    r={RADIUS}
                    fill="none"
                    stroke={SERIES[g.colorIndex % SERIES.length]}
                    strokeWidth="5"
                    strokeDasharray={`${pct} ${100 - pct}`}
                    strokeDashoffset={25 - offset}
                  />
                );
                offset += pct;
                return seg;
              })}
          </svg>
          <div className="donut-center">
            <span className="donut-label">{shortMonth.format(MONTHS[month])}</span>
            <span className="donut-value num">{formatHours(total)}</span>
          </div>
        </div>

        {entries.length === 0 ? (
          <p className="todos-empty">{emptyText}</p>
        ) : (
          <ul className="cat-list" aria-label={`${title} in ${monthName}`}>
            {entries.map((g, i) => {
              const h = hours[i][month];
              const pct = total > 0 ? (h / total) * 100 : 0;
              return (
                <li key={g.id} className="cat-row time-row">
                  <span className="cat-name">
                    <span className="dot" style={{ background: SERIES[g.colorIndex % SERIES.length] }} aria-hidden="true" />
                    {g.title}
                  </span>
                  <span className="cat-amount num">{formatHours(h)}</span>
                  <span className="cat-pct num">{pct.toFixed(0)}%</span>
                  <span className="cat-bar" aria-hidden="true">
                    <span style={{ width: `${pct}%`, background: SERIES[g.colorIndex % SERIES.length] }} />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
