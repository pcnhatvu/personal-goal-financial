import { CATEGORIES, CATEGORY_BY_ID } from '../data/categories';
import type { CategoryId, Expense } from '../types';
import { formatDayHeading, formatVnd, sumAmounts } from '../utils/format';

interface Props {
  expenses: Expense[];
  focusCategory: CategoryId | 'all';
  onFocus: (id: CategoryId | 'all') => void;
  onDelete: (id: string) => void;
}

export function TransactionList({ expenses, focusCategory, onFocus, onDelete }: Props) {
  const shown = focusCategory === 'all' ? expenses : expenses.filter((e) => e.category === focusCategory);
  const byDay = new Map<string, Expense[]>();
  for (const e of [...shown].sort((a, b) => b.date.localeCompare(a.date))) {
    byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  }

  return (
    <section className="card list-card" aria-labelledby="list-title">
      <div className="card-head">
        <div>
          <h2 id="list-title" className="card-title">Transactions</h2>
          <p className="card-sub num">
            {shown.length} {shown.length === 1 ? 'entry' : 'entries'} · {formatVnd(sumAmounts(shown))}
          </p>
        </div>
      </div>

      <div className="filter-chips" role="group" aria-label="Filter by category">
        <button type="button" className="chip" aria-pressed={focusCategory === 'all'} onClick={() => onFocus('all')}>
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className="chip"
            aria-pressed={focusCategory === c.id}
            onClick={() => onFocus(focusCategory === c.id ? 'all' : c.id)}
          >
            <span className="dot" style={{ background: c.color }} aria-hidden="true" />
            {c.label}
          </button>
        ))}
      </div>

      {byDay.size === 0 ? (
        <div className="empty">
          <p className="empty-title">No spending here yet</p>
          <p className="empty-text">
            {focusCategory === 'all'
              ? 'Log your first expense for this month with the form.'
              : `Nothing logged under ${CATEGORY_BY_ID[focusCategory].label} this month.`}
          </p>
        </div>
      ) : (
        <div className="tx-scroll">
          {[...byDay.entries()].map(([day, items]) => (
            <div key={day} className="tx-day">
              <h3 className="tx-day-head">
                <span>{formatDayHeading(day)}</span>
                <span className="num">{formatVnd(sumAmounts(items))}</span>
              </h3>
              <ul className="tx-items">
                {items.map((e) => {
                  const cat = CATEGORY_BY_ID[e.category];
                  return (
                    <li key={e.id} className="tx">
                      <span className="dot" style={{ background: cat.color }} aria-hidden="true" />
                      <span className="tx-main">
                        <span className="tx-note">{e.note || cat.label}</span>
                        <span className="tx-cat">{cat.label}</span>
                      </span>
                      <span className="tx-amount num">{formatVnd(e.amount)}</span>
                      <button
                        type="button"
                        className="icon-btn icon-btn-quiet"
                        onClick={() => onDelete(e.id)}
                        aria-label={`Delete ${e.note || cat.label}, ${formatVnd(e.amount)}`}
                      >
                        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                        </svg>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
