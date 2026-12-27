# Personal Goal Financial

Minimal full-stack starter modelled on the `ccb-hu-tm-nova` layout.

```
personal_goal_financial/
└── src/
    ├── api/   Quarkus 3 REST API (Java 25, Maven wrapper), package com.personal.pgf, served under /pgf
    └── ui/    React 19 + Vite + TypeScript SPA
        └── src/
            ├── App.tsx          shell: header tabs + hash routing (#/finance, #/goals)
            ├── components/      shared header (AppHeader, PeriodSwitcher)
            ├── utils/dates.ts   shared date helpers
            ├── finance/         Finance section (page, components, sample data)
            └── goals/           Personal goals section (page, components, sample data)
```

The app has two sections, switched with the tabs in the header: **Finance** and **Goals**.
The API stores Finance and Goals data in MySQL 8. The UI uses the API when it is reachable and switches to
browser-generated sample data when the API or database is unavailable.

## Finance dashboard

The dashboard tracks daily spending and summarises each month by category
(Eat, Move, Invest, Mandatory, Incurred, Others). Each month records one main income
(salary) plus any number of other-income entries (amount, date, required note) that can
be edited or removed; "Left over" is total income minus everything spent,
including Invest, shown for the selected month and for the whole year to date. With a working database, finance
entries are loaded from and saved to the API. If the API/database cannot be reached, generated sample data
(`src/ui/src/finance/data/sampleExpenses.ts`) is shown instead; changes made in that fallback mode reset on reload.

Each year can have an invest goal (for example ₫400,000,000 for 2027). The "Invested in {year}" KPI shows
a progress bar and the percentage of the goal reached so far, plus how much is left to go. Use "Set goal" /
"Edit goal" in that tile to change it; saving an empty value removes the goal for that year.

The dashboard works across years, so the same template is used from 2027 onwards with no yearly setup.
The month arrows move between years; for January, the previous-month comparison uses December of the
year before. The year table has its own ‹ year › switcher. Past years show all 12 months, and you can
go back to the earliest year that has data.

## Goals dashboard

The Goals section (`#/goals`) tracks personal goals per year; the ‹ year › switcher covers past years
and next year. There are two kinds of goal, and each has its own todo list:

- **Whole-year goals** have a time budget (for example "Read books, 365 h"). Log hours against a date;
  the bar shows hours logged, and in the current year a vertical marker shows where you should be today.
  The status says whether you are ahead, on pace or behind, and how many hours per day are needed to finish.
- **Deadline goals** have a due date in that year and show the days left (or overdue). A deadline goal is
  complete when all its todos are ticked.

Goals are shown as a list: each row shows the title, start date, status and progress. Click a row to expand its details (dates, Edit/Remove, time logging, todos, time log) and click again to collapse it. A newly added goal opens automatically. "Add a goal for {year}" is a row in the same style: click it to expand the add form and click it again to collapse it.

Both goal kinds log time (hours per day) from their start date. Tick "Do it daily" when adding or editing a goal to track streaks: a flame badge next to the title shows the current streak (consecutive days with time logged; it keeps counting while today is not logged yet, and drops to 0 after a missed day, so the next logged day starts again at 1), and the details show the best streak. The "Time on whole-year goals" and "Time on deadline goals" panels show the hours logged in each month of the year (a bar per month). Select a month to see its split by goal, as a donut with hours and percentages, like "By category" on the Finance page.
A goal added in the current year starts today; a goal added
for another year starts on 1 January of that year. A whole-year goal's pace runs from its start date to
31 December, so a goal added in December expects only the hours for the remaining days. Time can be logged,
and deadlines set, only from the start date onwards.

The header shows today's date and the days left until 31 December, next to the API status.

Goals are loaded from and saved to the API when it is available. If the API/database cannot be reached, generated
sample goals (`src/ui/src/goals/data/sampleGoals.ts`) are shown instead; changes made in fallback mode reset on
reload.

## Data source indicator

The header shows **Live data** when the page is using the API and **Sample data** when it is using its local
fallback. In fallback mode, changes are not written to MySQL and are lost when the page reloads.

## Run everything with Docker Compose

Install and start Docker Desktop. Set your existing MySQL credentials in `src/api/.env` (copy
`src/api/.env.example` there if needed). Compose uses that same private, git-ignored file and connects to MySQL on
the Windows host by default. If the MySQL host, port, or database name differs, copy the root `.env.example` to
`.env` and edit `DB_URL`. MySQL must allow connections from Docker Desktop, and the configured user needs permission
to apply Flyway migrations.

Then double-click `start.bat` (or run `docker compose up --build -d`). Docker builds and starts the UI and API,
which connects directly to that MySQL database. Flyway applies any pending migrations, and `start.bat` waits for the
API before opening [http://localhost:3000](http://localhost:3000). Only the UI is exposed on this machine.

Double-click `stop.bat` or run `docker compose down` to stop the app. This does not stop MySQL or remove its data.

## Run services separately for development

This requires JDK 25 (`JAVA_HOME` set), Node.js 20+, and a configured MySQL database. See
[docs/database-setup.md](docs/database-setup.md) for the manual database setup.

## Run locally

API (http://localhost:8080/pgf/api/categories; needs a database, otherwise it answers 503):

```powershell
cd src\api
.\mvnw.cmd quarkus:dev
```

UI (http://localhost:3000, proxies `/pgf` to the API):

```powershell
cd src\ui
npm install
npm run dev
```

Set `FINANCE_API_TARGET` to point the UI dev proxy at a different API host/port.

### Database

First-time setup: see [docs/database-setup.md](docs/database-setup.md).

The API connects to MySQL 8.0.19+ using these environment variables (defaults in brackets):

| Variable | Purpose |
|---|---|
| `DB_URL` | JDBC URL [`jdbc:mysql://localhost:3306/personal_goal_financial`] |
| `DB_USERNAME` / `DB_PASSWORD` | Credentials [`pgf` / empty] |
| `DB_POOL_MAX` | Maximum pool connections [`8`] |
| `DB_MIGRATE_AT_START` | `true` makes Flyway apply `src/api/src/main/resources/db/migration` on startup (`V1` Finance, `V2` Goals) [`false`] |

In dev mode, copy `src/api/.env` to `.env` in the same folder; it is git-ignored.
Without a database the API still starts. The pool opens connections only when something uses it,
and endpoints then answer `503` (problem+json) instead of hanging.

`APP_ZONE` [`Asia/Ho_Chi_Minh`] sets the time zone for "today" (future-date checks, partial month).

## Test / build

```powershell
cd src\api; .\mvnw.cmd verify
cd src\ui; npm run build
```

The API tests mock the repositories and need no database. `DatabaseIntegrationTest` runs the full REST flow
against a real, empty MySQL database (Flyway migrates it; the test deletes all rows first) and runs only when
`DB_IT=true`:

```powershell
$env:DB_IT='true'; $env:DB_IT_URL='jdbc:mysql://localhost:3306/personal_goal_financial_test'
$env:DB_IT_USERNAME='root'; $env:DB_IT_PASSWORD='...'
cd src\api; .\mvnw.cmd verify
```
