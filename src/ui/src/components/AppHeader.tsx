import type { ReactNode } from 'react';
import type { ApiHealth } from '../services/api';
import { daysBetween, formatLongDate, toISODate } from '../utils/dates';

export type Section = 'finance' | 'goals';
export type ApiState = 'checking' | ApiHealth;

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'finance', label: 'Finance' },
  { id: 'goals', label: 'Goals' },
];

const API_LABEL: Record<ApiState, string> = {
  checking: 'Checking API…',
  online: 'API connected',
  'no-database': 'API connected · no database',
  offline: 'API offline',
};

interface Props {
  section: Section;
  api: ApiState;
  dataSource: 'live' | 'sample';
  /** The section's period switcher (month for Finance, year for Goals), centred in the bar. */
  children: ReactNode;
}

export function AppHeader({ section, api, dataSource, children }: Props) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <span className="brand-name">Personal</span>
          <nav className="section-tabs" aria-label="Sections">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#/${s.id}`} aria-current={s.id === section ? 'page' : undefined}>
                {s.label}
              </a>
            ))}
          </nav>
        </div>

        {children}

        <div className="topbar-end">
          <span className="badge" title={dataSource === 'live' ? 'Using data stored in the database' : 'Using browser-generated sample data'}>
            {dataSource === 'live' ? 'Live data' : 'Sample data'}
          </span>
          <TodayInfo />
          <span className={`api-status api-${api}`} role="status" title={API_LABEL[api]}>
            <span className="api-dot" aria-hidden="true" />
            <span className="api-label">{API_LABEL[api]}</span>
          </span>
        </div>
      </div>
    </header>
  );
}

const shortDate = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' });

/** Today's date and the days left until 31 December, e.g. "Sat, Dec 26, 2026 · 5 days left in 2026". */
function TodayInfo() {
  const now = new Date();
  const today = toISODate(now);
  const year = now.getFullYear();
  const left = daysBetween(today, `${year}-12-31`);
  const leftText = left === 0 ? 'Last day of the year' : `${left} ${left === 1 ? 'day' : 'days'} left`;
  return (
    <time className="today-info" dateTime={today} title={`${formatLongDate(today)} · ${leftText} in ${year}`}>
      <span className="today-long">{formatLongDate(today)}</span>
      <span className="today-short">{shortDate.format(now)}</span>
      {' · '}
      <span className="today-left num">{leftText}</span>
      {left > 0 && <span className="today-long"> in {year}</span>}
    </time>
  );
}

interface SwitcherProps {
  label: string;
  title: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}

/** ‹ title › with previous/next buttons; `label` names the period for screen readers ("month", "year"). */
export function PeriodSwitcher({ label, title, canPrev, canNext, onPrev, onNext }: SwitcherProps) {
  return (
    <nav className="month-switcher" aria-label={label}>
      <button type="button" className="icon-btn" onClick={onPrev} disabled={!canPrev} aria-label={`Previous ${label}`}>
        <Chevron dir="left" />
      </button>
      <h1 className="month-title" aria-live="polite">{title}</h1>
      <button type="button" className="icon-btn" onClick={onNext} disabled={!canNext} aria-label={`Next ${label}`}>
        <Chevron dir="right" />
      </button>
    </nav>
  );
}

export function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d={dir === 'left' ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}