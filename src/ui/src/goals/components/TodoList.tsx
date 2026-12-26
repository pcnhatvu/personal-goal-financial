import { useState, type FormEvent } from 'react';
import type { Todo } from '../types';

interface Props {
  goalId: string;
  goalTitle: string;
  todos: Todo[];
  onChange: (todos: Todo[]) => void;
}

export function TodoList({ goalId, goalTitle, todos, onChange }: Props) {
  const [text, setText] = useState('');
  const done = todos.filter((t) => t.done).length;
  const inputId = `todo-new-${goalId}`;

  function add(e: FormEvent) {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    onChange([...todos, { id: crypto.randomUUID(), text: value, done: false }]);
    setText('');
  }

  return (
    <div className="todos">
      <h4 className="todos-title">
        Todos <span className="todos-count num">{done}/{todos.length}</span>
      </h4>
      {todos.length === 0 ? (
        <p className="todos-empty">Break this goal into steps you can tick off.</p>
      ) : (
        <ul className="todo-list">
          {todos.map((t) => (
            <li key={t.id} className={`todo${t.done ? ' is-done' : ''}`}>
              <label className="todo-label">
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={() => onChange(todos.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                />
                <span>{t.text}</span>
              </label>
              <button
                type="button"
                className="icon-btn icon-btn-quiet"
                onClick={() => onChange(todos.filter((x) => x.id !== t.id))}
                aria-label={`Remove todo “${t.text}”`}
              >
                <CrossIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="todo-add" onSubmit={add}>
        <label htmlFor={inputId} className="visually-hidden">New todo for {goalTitle}</label>
        <input
          id={inputId}
          className="input input-sm"
          placeholder="Add a todo"
          maxLength={120}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-secondary btn-sm" disabled={!text.trim()}>Add</button>
      </form>
    </div>
  );
}

export function CrossIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}