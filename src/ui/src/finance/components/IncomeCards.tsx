import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { OtherIncome } from '../types';
import { formatAmountInput, formatDayHeading, formatVnd, parseAmount, sumAmounts } from '../utils/format';

function useFlash() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg(null), 3000);
    return () => window.clearTimeout(t);
  }, [msg]);
  return [msg, setMsg] as const;
}

interface MainProps {
  monthLabel: string;
  value: number;
  onSave: (amount: number) => void;
}

/** Remount with a month key so the input resets when the selected month changes. */
export function MainIncomeCard({ monthLabel, value, onSave }: MainProps) {
  const [main, setMain] = useState(formatAmountInput(String(value)));
  const [msg, setMsg] = useFlash();
  const dirty = parseAmount(main) !== value;

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave(parseAmount(main));
    setMsg('Salary saved.');
  }

  return (
    <section className="card" aria-labelledby="main-income-title">
      <div className="card-head">
        <div>
          <h2 id="main-income-title" className="card-title">Main income</h2>
          <p className="card-sub">Salary for {monthLabel}, received once a month</p>
        </div>
      </div>
      <form className="form income-main" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="income-main">Amount (VND)</label>
          <div className="inline-input">
            <input
              id="income-main"
              className="input num"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={main}
              onChange={(e) => setMain(formatAmountInput(e.target.value))}
            />
            <button type="submit" className="btn btn-secondary" disabled={!dirty}>Save</button>
          </div>
          <p className="form-msg" aria-live="polite">
            {msg && <span className="is-success">{msg}</span>}
          </p>
        </div>
      </form>
    </section>
  );
}

interface OtherProps {
  monthLabel: string;
  items: OtherIncome[];
  defaultDate: string;
  minDate: string;
  maxDate: string;
  onAdd: (income: Omit<OtherIncome, 'id'>) => void;
  onUpdate: (income: OtherIncome) => void;
  onDelete: (id: string) => void;
}

/** Remount with a month key so an in-progress edit is dropped when the selected month changes. */
export function OtherIncomeCard({ monthLabel, items, defaultDate, minDate, maxDate, onAdd, onUpdate, onDelete }: OtherProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useFlash();
  const amountRef = useRef<HTMLInputElement>(null);
  const sorted = [...items].sort((a, b) => b.date.localeCompare(a.date));
  const parsed = parseAmount(amount);

  function reset() {
    setEditingId(null);
    setAmount('');
    setNote('');
    setDate(defaultDate);
    setError(null);
  }

  function startEdit(item: OtherIncome) {
    setEditingId(item.id);
    setAmount(formatAmountInput(String(item.amount)));
    setNote(item.note);
    setDate(item.date);
    setError(null);
    amountRef.current?.focus();
  }

  function remove(item: OtherIncome) {
    onDelete(item.id);
    if (editingId === item.id) reset();
    setMsg(`Removed “${item.note}”.`);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (parsed <= 0) return setError('Enter an amount greater than 0.');
    if (!note.trim()) return setError('Add a note so you know where it came from.');
    if (!date || date < minDate || date > maxDate) return setError('Pick a date in the selected month, up to today.');
    const value = { amount: parsed, note: note.trim(), date };
    if (editingId) {
      onUpdate({ ...value, id: editingId });
      setMsg('Changes saved.');
    } else {
      onAdd(value);
      setMsg(`Added ${formatVnd(parsed)}.`);
    }
    reset();
  }

  return (
    <section className="card" aria-labelledby="other-income-title">
      <div className="card-head">
        <div>
          <h2 id="other-income-title" className="card-title">Other income</h2>
          <p className="card-sub num">
            {monthLabel} · {items.length} {items.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>
        <span className="card-total num" aria-label="Total other income">{formatVnd(sumAmounts(items))}</span>
      </div>

      <div className="income-other">
      {sorted.length === 0 ? (
        <p className="empty-inline">No other income this month. Add freelance work, bonuses, interest or gifts below.</p>
      ) : (
        <ul className="income-list">
          {sorted.map((item) => (
            <li key={item.id} className="tx" aria-current={editingId === item.id || undefined}>
              <span className="tx-main">
                <span className="tx-note" title={item.note}>{item.note}</span>
                <span className="tx-cat">{formatDayHeading(item.date)}</span>
              </span>
              <span className="tx-amount num">{formatVnd(item.amount)}</span>
              <button
                type="button"
                className="icon-btn icon-btn-quiet icon-btn-edit"
                onClick={() => startEdit(item)}
                aria-label={`Edit ${item.note}, ${formatVnd(item.amount)}`}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M10.5 2.5l3 3L6 13H3v-3z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-quiet"
                onClick={() => remove(item)}
                aria-label={`Remove ${item.note}, ${formatVnd(item.amount)}`}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className="form income-other-form" onSubmit={submit} noValidate aria-label={editingId ? 'Edit other income' : 'Add other income'}>
        <div className="field-row">
          <div className="field">
            <label htmlFor="other-amount">Amount (VND)</label>
            <input
              id="other-amount"
              ref={amountRef}
              className="input num"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={amount}
              onChange={(e) => {
                setAmount(formatAmountInput(e.target.value));
                if (error) setError(null);
              }}
              aria-invalid={!!error && parsed <= 0}
              aria-describedby={error ? 'other-error' : undefined}
            />
          </div>
          <div className="field">
            <label htmlFor="other-date">Date</label>
            <input
              id="other-date"
              type="date"
              className="input"
              value={date}
              min={minDate}
              max={maxDate}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="other-note">Note</label>
          <input
            id="other-note"
            className="input"
            placeholder="e.g. Freelance logo design"
            value={note}
            maxLength={80}
            onChange={(e) => {
              setNote(e.target.value);
              if (error) setError(null);
            }}
            aria-invalid={!!error && parsed > 0 && !note.trim()}
            aria-describedby={error ? 'other-error' : undefined}
          />
        </div>
        <div className="form-foot">
          <button type="submit" className="btn btn-secondary">{editingId ? 'Save changes' : 'Add other income'}</button>
          {editingId && (
            <button type="button" className="btn btn-ghost" onClick={reset}>Cancel</button>
          )}
          <p className="form-msg" aria-live="polite">
            {error ? (
              <span id="other-error" className="is-error">{error}</span>
            ) : msg ? (
              <span className="is-success">{msg}</span>
            ) : null}
          </p>
        </div>
      </form>
      </div>
    </section>
  );
}
