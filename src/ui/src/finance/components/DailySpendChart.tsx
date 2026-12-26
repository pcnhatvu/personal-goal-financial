import { useMemo, useState } from 'react';
import { CATEGORIES, FIXED_CATEGORIES } from '../data/categories';
import type { CategoryId, Expense } from '../types';
import { daysInMonth, formatCompact, formatVnd, monthPrefix, niceCeil } from '../utils/format';

interface Props {
  year: number;
  month: number;
  expenses: Expense[];
  today: string;
  focusCategory: CategoryId | 'all';
}

type View = 'daily' | 'all';

export function DailySpendChart({ year, month, expenses, today, focusCategory }: Props) {
  const [view, setView] = useState<View>('daily');
  const visible = view === 'all' ? CATEGORIES : CATEGORIES.filter((c) => !FIXED_CATEGORIES.includes(c.id));
  const dayCount = daysInMonth(year, month);
  const prefix = monthPrefix(year, month);

  const days = useMemo(() => {
    const rows = Array.from({ length: dayCount }, (_, i) => {
      const iso = `${prefix}-${String(i + 1).padStart(2, '0')}`;
      const byCat = Object.fromEntries(CATEGORIES.map((c) => [c.id, 0])) as Record<CategoryId, number>;
      return { day: i + 1, iso, byCat, total: 0 };
    });
    for (const e of expenses) {
      if (view === 'daily' && FIXED_CATEGORIES.includes(e.category)) continue;
      const row = rows[Number(e.date.slice(8, 10)) - 1];
      row.byCat[e.category] += e.amount;
      row.total += e.amount;
    }
    return rows;
  }, [expenses, dayCount, prefix, view]);

  const max = niceCeil(Math.max(...days.map((d) => d.total), 1));

  return (
    <section className="card chart-card" aria-labelledby="daily-title">
      <div className="card-head">
        <div>
          <h2 id="daily-title" className="card-title">Daily spending</h2>
          <p className="card-sub">
            {view === 'daily' ? 'Day-to-day spending, excluding Mandatory and Invest' : 'Everything, including rent and investments'}
          </p>
        </div>
        <div className="segmented" role="group" aria-label="Chart scope">
          <button type="button" aria-pressed={view === 'daily'} onClick={() => setView('daily')}>Day-to-day</button>
          <button type="button" aria-pressed={view === 'all'} onClick={() => setView('all')}>All</button>
        </div>
      </div>

      <div className="chart">
        <div className="chart-axis" aria-hidden="true">
          <span className="num">{formatCompact(max)}</span>
          <span className="num">{formatCompact(max / 2)}</span>
          <span className="num">0</span>
        </div>
        <ol className="chart-plot" style={{ gridTemplateColumns: `repeat(${dayCount}, 1fr)` }}>
          {days.map((d) => {
            const isFuture = d.iso > today;
            const label = `${d.day}: ${formatVnd(d.total)}`;
            return (
              <li
                key={d.iso}
                className={`chart-day${d.iso === today ? ' is-today' : ''}${isFuture ? ' is-future' : ''}${d.day > dayCount - 6 ? ' tip-left' : ''}`}
                tabIndex={isFuture ? -1 : 0}
                aria-label={isFuture ? `Day ${d.day}: upcoming` : `Day ${label}`}
              >
                <div className="chart-stack" style={{ height: `${(d.total / max) * 100}%` }}>
                  {visible.map((c) =>
                    d.byCat[c.id] > 0 ? (
                      <span
                        key={c.id}
                        className={`chart-seg${focusCategory !== 'all' && focusCategory !== c.id ? ' is-dim' : ''}`}
                        style={{ flexGrow: d.byCat[c.id], background: c.color }}
                      />
                    ) : null,
                  )}
                </div>
                <span className="chart-day-label num" aria-hidden="true">{d.day}</span>
                {!isFuture && d.total > 0 && (
                  <div className="chart-tip" role="tooltip">
                    <strong className="num">{formatVnd(d.total)}</strong>
                    {visible
                      .filter((c) => d.byCat[c.id] > 0)
                      .map((c) => (
                        <span key={c.id} className="chart-tip-row">
                          <span className="dot" style={{ background: c.color }} aria-hidden="true" />
                          {c.label}
                          <span className="num">{formatVnd(d.byCat[c.id])}</span>
                        </span>
                      ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <ul className="legend" aria-label="Legend">
        {visible.map((c) => (
          <li key={c.id}>
            <span className="dot" style={{ background: c.color }} aria-hidden="true" />
            {c.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
