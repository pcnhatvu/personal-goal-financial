import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CATEGORY_BY_ID } from '../data/categories';
import { formatAmountInput, formatCompact, formatVnd, parseAmount } from '../utils/format';

interface Props {
  year: number;
  isPartial: boolean;
  invested: number;
  investedThisMonth: number;
  goal: number | undefined;
  /** `undefined` removes the goal. */
  onSaveGoal: (amount: number | undefined) => void;
}

export function InvestGoalKpi({ year, isPartial, invested, investedThisMonth, goal, onSaveGoal }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const percent = goal ? (invested / goal) * 100 : 0;
  const inputId = `invest-goal-${year}`;
  const goalBtn = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  useEffect(() => {
    if (!editing && returnFocus.current) {
      returnFocus.current = false;
      goalBtn.current?.focus();
    }
  }, [editing]);
  const close = () => {
    returnFocus.current = true;
    setEditing(false);
  };

  const startEdit = () => {
    setDraft(goal ? formatAmountInput(String(goal)) : '');
    setEditing(true);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const amount = parseAmount(draft);
    onSaveGoal(amount > 0 ? amount : undefined);
    close();
  };

  return (
    <div className="kpi">
      <span className="kpi-label">
        <span className="dot" style={{ background: CATEGORY_BY_ID.invest.color }} aria-hidden="true" /> Invested in {year}
        {isPartial ? ' so far' : ''}
      </span>
      <span className="kpi-value num">{formatVnd(invested)}</span>

      {editing ? (
        <form className="goal-form" onSubmit={submit} noValidate>
          <label htmlFor={inputId} className="visually-hidden">Invest goal for {year} in VND</label>
          <input
            id={inputId}
            className="input input-sm num"
            inputMode="numeric"
            autoComplete="off"
            placeholder={`Goal for ${year}`}
            value={draft}
            onChange={(e) => setDraft(formatAmountInput(e.target.value))}
            onKeyDown={(e) => e.key === 'Escape' && close()}
            autoFocus
          />
          <div className="goal-actions">
            <button type="submit" className="btn btn-secondary btn-sm">Save</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={close}>Cancel</button>
          </div>
        </form>
      ) : goal ? (
        <>
          <div
            className="goal-bar"
            role="progressbar"
            aria-label={`Invest goal progress for ${year}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, Math.round(percent))}
            aria-valuetext={`${percent.toFixed(0)}% of ${formatVnd(goal)}`}
          >
            <span className="goal-fill" style={{ width: `${Math.min(100, percent)}%` }} />
          </div>
          <span className="kpi-meta num">
            <strong className={percent >= 100 ? 'goal-done' : 'goal-pct'}>{percent.toFixed(0)}%</strong> of{' '}
            <span title={formatVnd(goal)}>{formatCompact(goal)}</span> goal
          </span>
          <span className="kpi-meta num">
            {percent >= 100 ? 'Goal reached' : `${formatCompact(goal - invested)} to go`} ·{' '}
            <button ref={goalBtn} type="button" className="link-btn" onClick={startEdit} aria-label={`Edit invest goal for ${year}`}>
              Edit goal
            </button>
          </span>
        </>
      ) : (
        <span className="kpi-meta num">
          {formatCompact(investedThisMonth)} this month ·{' '}
          <button ref={goalBtn} type="button" className="link-btn" onClick={startEdit} aria-label={`Set invest goal for ${year}`}>
            Set goal
          </button>
        </span>
      )}
    </div>
  );
}
