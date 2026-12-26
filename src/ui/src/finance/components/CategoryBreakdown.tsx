import { CATEGORIES } from '../data/categories';
import type { CategoryId } from '../types';
import { formatCompact, formatVnd } from '../utils/format';

interface Props {
  totals: Record<CategoryId, number>;
  focusCategory: CategoryId | 'all';
  onFocus: (id: CategoryId | 'all') => void;
}

const RADIUS = 15.9155; // circumference = 100, so dash lengths are percentages

export function CategoryBreakdown({ totals, focusCategory, onFocus }: Props) {
  const total = CATEGORIES.reduce((acc, c) => acc + totals[c.id], 0);
  let offset = 0;

  return (
    <section className="card breakdown" aria-labelledby="breakdown-title">
      <div className="card-head">
        <div>
          <h2 id="breakdown-title" className="card-title">By category</h2>
          <p className="card-sub">Select a category to highlight it everywhere</p>
        </div>
      </div>

      <div className="breakdown-body">
        <div className="donut">
          <svg viewBox="0 0 42 42" role="img" aria-label="Share of spending by category">
            <circle cx="21" cy="21" r={RADIUS} fill="none" stroke="var(--surface-sunken)" strokeWidth="5" />
            {total > 0 &&
              CATEGORIES.map((c) => {
                const pct = (totals[c.id] / total) * 100;
                const seg = (
                  <circle
                    key={c.id}
                    cx="21"
                    cy="21"
                    r={RADIUS}
                    fill="none"
                    stroke={c.color}
                    strokeWidth="5"
                    strokeDasharray={`${pct} ${100 - pct}`}
                    strokeDashoffset={25 - offset}
                    className={focusCategory !== 'all' && focusCategory !== c.id ? 'is-dim' : ''}
                  />
                );
                offset += pct;
                return seg;
              })}
          </svg>
          <div className="donut-center">
            <span className="donut-label">Total</span>
            <span className="donut-value num">{formatCompact(total)}</span>
          </div>
        </div>

        <ul className="cat-list">
          {CATEGORIES.map((c) => {
            const pct = total > 0 ? (totals[c.id] / total) * 100 : 0;
            const active = focusCategory === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className={`cat-row${active ? ' is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onFocus(active ? 'all' : c.id)}
                  title={c.hint}
                >
                  <span className="cat-name">
                    <span className="dot" style={{ background: c.color }} aria-hidden="true" />
                    {c.label}
                  </span>
                  <span className="cat-amount num">{formatVnd(totals[c.id])}</span>
                  <span className="cat-pct num">{pct.toFixed(0)}%</span>
                  <span className="cat-bar" aria-hidden="true">
                    <span style={{ width: `${pct}%`, background: c.color }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
