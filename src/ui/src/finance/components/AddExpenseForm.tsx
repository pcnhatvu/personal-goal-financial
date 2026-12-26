import { useEffect, useState, type FormEvent } from 'react';
import { CATEGORIES } from '../data/categories';
import type { CategoryId, Expense } from '../types';
import { formatAmountInput, formatVnd, parseAmount } from '../utils/format';

interface Props {
  defaultDate: string;
  minDate: string;
  maxDate: string;
  onAdd: (expense: Omit<Expense, 'id'>) => void;
}

export function AddExpenseForm({ defaultDate, minDate, maxDate, onAdd }: Props) {
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<CategoryId>('eat');
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => setDate(defaultDate), [defaultDate]);

  useEffect(() => {
    if (!saved) return;
    const t = window.setTimeout(() => setSaved(null), 3000);
    return () => window.clearTimeout(t);
  }, [saved]);

  const parsed = parseAmount(amount);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!parsed || parsed <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (!date || date < minDate || date > maxDate) {
      setError('Pick a date in the selected month, up to today.');
      return;
    }
    onAdd({ amount: parsed, category, date, note: note.trim() });
    setSaved(`Added ${formatVnd(parsed)} to ${CATEGORIES.find((c) => c.id === category)?.label}.`);
    setAmount('');
    setNote('');
    setError(null);
  }

  return (
    <section className="card add-card" aria-labelledby="add-title">
      <div className="card-head">
        <h2 id="add-title" className="card-title">Log a spend</h2>
        <p className="form-msg" aria-live="polite">
          {error ? (
            <span id="form-error" className="is-error">{error}</span>
          ) : saved ? (
            <span className="is-success">{saved}</span>
          ) : null}
        </p>
      </div>
      <form className="add-bar" onSubmit={submit} noValidate>
        <div className="field add-amount">
          <label htmlFor="amount">Amount (VND)</label>
          <input
            id="amount"
            className="input input-amount num"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={amount}
            onChange={(e) => {
              setAmount(formatAmountInput(e.target.value));
              if (error) setError(null);
            }}
            aria-invalid={!!error && !parsed}
            aria-describedby={error ? 'form-error' : undefined}
          />
        </div>

        <div className="field add-date">
          <label htmlFor="date">Date</label>
          <input
            id="date"
            type="date"
            className="input"
            value={date}
            min={minDate}
            max={maxDate}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="field add-note">
          <label htmlFor="note">
            Note <span className="optional">optional</span>
          </label>
          <input
            id="note"
            className="input"
            placeholder="e.g. Lunch with team"
            value={note}
            maxLength={80}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <fieldset className="field add-category">
          <legend>Category</legend>
          <div className="chips">
            {CATEGORIES.map((c) => (
              <label key={c.id} className="chip" title={c.hint}>
                <input
                  type="radio"
                  name="category"
                  value={c.id}
                  checked={category === c.id}
                  onChange={() => setCategory(c.id)}
                />
                <span className="dot" style={{ background: c.color }} aria-hidden="true" />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" className="btn btn-primary add-submit">Add expense</button>
      </form>
    </section>
  );
}