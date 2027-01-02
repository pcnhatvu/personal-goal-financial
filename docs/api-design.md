# API design

This REST API supplies the Finance and Goals pages when MySQL is available; the UI's generated sample data remains as an offline fallback. It is built on the MySQL schema in
[database-design.md](database-design.md). The full contract is in [openapi.yaml](openapi.yaml)
(OpenAPI 3.1, passes `redocly lint`). You can open it in any OpenAPI viewer, for example
`npx @redocly/cli preview-docs docs/openapi.yaml`.

The Finance endpoints are implemented in `src/api` (see "Mapping to code"), as are the Goals endpoints (see "Goals endpoints"). The UI uses these endpoints when the API and database are reachable and keeps its generated sample data as an offline fallback.

## Conventions

| Topic | Rule |
|---|---|
| Base URL | `/pgf/api/...` (Quarkus `quarkus.http.root-path=/pgf`; the Vite dev server proxies it) |
| Money | Whole VND as JSON integers (`45000`). Stored as `BIGINT` and handled as `long` in Java. JavaScript numbers are exact up to 9×10¹⁵, far above any amount here |
| Dates | `YYYY-MM-DD` for days, `YYYY-MM` for months, a 4-digit integer for years. No times or time zones |
| Today | The server calculates "today" in `Asia/Ho_Chi_Minh` (a config property). This drives `isPartial`, `daysElapsed`, the future-date check and `currentYear` |
| Names | camelCase JSON. Category codes are the same strings as in the UI and the database (`eat`, `move`, …) |
| Writes | `POST` creates and returns `201` with a `Location` header and the new resource. `PUT` replaces or upserts and returns `200` with the result. `DELETE` returns `204` |
| Errors | `application/problem+json` (RFC 9457). `400` for invalid input, with an `errors[]` list of `{field, message}`; `404` for an unknown id; `503` when the database is unreachable. Database `CHECK` and foreign-key failures should never reach the client, because the same rules are checked first |
| Lists | No paging: a month holds at most a few hundred rows |
| Security | None for now: it's a single user on a local machine. Before exposing it beyond `localhost`, add authentication (for example OIDC or a simple API token) and HTTPS |

## Endpoints

### Reference
| Method and path | Purpose | SQL |
|---|---|---|
| `GET /api/categories` | The 6 categories in display order (label, hint, `fixed`) | `SELECT … FROM category ORDER BY sort_order` |
| `GET /api/years` | `{firstYear, currentYear, today}` for the month and year arrows | "Earliest year" query in `queries.sql` |

### Expenses
| Method and path | Purpose | Notes |
|---|---|---|
| `GET /api/expenses?month=2027-01[&category=eat]` | Transactions list, newest first | Uses a half-open date range so the `ix_expense_spent_on` index is used |
| `POST /api/expenses` | Log a spend | Body `{spentOn, amount, categoryCode, note?}`. Rules: `amount ≥ 1`, the category must exist, `spentOn ≤ today`, note at most 255 characters |
| `DELETE /api/expenses/{id}` | Remove a transaction | `404` if the id is unknown |

### Income
| Method and path | Purpose | Notes |
|---|---|---|
| `GET /api/main-income/2027-01` | The month's salary | Returns `amount: 0` when not set, as the UI shows |
| `PUT /api/main-income/2027-01` | Set the salary | Body `{amount ≥ 0}`. Upsert (`INSERT … AS new ON DUPLICATE KEY UPDATE`), so there is still only one salary per month |
| `GET /api/other-incomes?month=2027-01` | Other income card, oldest first | |
| `POST /api/other-incomes` | Add an entry | Body `{receivedOn, amount ≥ 1, note}`. `note` is required and is trimmed; a blank note is rejected |
| `PUT /api/other-incomes/{id}` | Edit an entry (the card's edit mode) | Replaces all fields; same rules as `POST` |
| `DELETE /api/other-incomes/{id}` | Remove an entry | |

### Invest goals
| Method and path | Purpose | Notes |
|---|---|---|
| `GET /api/invest-goals/2027` | The goal for a year | `404` when no goal is set |
| `PUT /api/invest-goals/2027` | Set or edit the goal | Body `{amount ≥ 1}`, for example `400000000`. Upsert |
| `DELETE /api/invest-goals/2027` | Clear the goal (the UI's "save empty") | Always `204`, so repeating it is safe |

### Summaries (read-only)
| Method and path | Feeds | Content |
|---|---|---|
| `GET /api/summaries/months/2027-01` | Month KPI tiles, Daily spending chart, By category | `income {main, other, total}`, `spent`, `leftOver`, `invested`, `dailyAverage`, `isPartial`, `daysElapsed`, `comparison {previousMonth, days, previousSpent, changePercent}`, `byCategory[6]`, `byDay[]` (each day with its 6 category totals) |
| `GET /api/summaries/years/2027` | Year KPI tiles, invest goal progress, Year table | Year `income`, `spent`, `leftOver`, `invested`; `investGoal {amount, percent, remaining, reached}` or `null`; `months[12]`, each with `income`, `spent`, `leftOver`, `byCategory[6]` and `isFuture` |

All calculations move from the UI to the server, so every screen uses the same numbers:
- the previous-month comparison, which uses only the first N days while the current month is in progress
- the daily average
- left over, where Invest counts as spending
- goal percent

`byCategory` always has 6 entries in display order, including categories at 0. `byDay` has an entry for every day, so the chart needs no gap-filling.

## Goals endpoints

Implemented in `src/api` (see "Goals code" below). Built on the Goals tables in `V2__goals.sql` (see the Goals section of
[database-design.md](database-design.md)) and part of the same contract in [openapi.yaml](openapi.yaml), tag `Goals`.
The conventions above apply, plus:

| Topic | Rule |
|---|---|
| Hours | JSON numbers in quarter steps (`1.5`, `0.25`). Stored as `DECIMAL(4,2)`, `BigDecimal` in Java. Calculated hours are rounded to 2 decimals, percents to 1 decimal |
| Year of a goal | The year of its start date. On create the server sets `startDate`: today for the current year, otherwise 1 January of the chosen year (as the UI's `newGoalStartDate`). `kind`, `year` and `startDate` never change afterwards |
| Calculated fields | Pace, status, days left, streaks and every total are worked out by the server from the rows (the same rules as `src/ui/src/goals/utils.ts`), so the UI only displays them |
| Ownership | Todos and time logs are addressed under their goal. A todo or log id that belongs to another goal is a `404` |

### Reference and lists
| Method and path | Purpose | Notes |
|---|---|---|
| `GET /api/goals/years` | `{firstYear, lastYear, currentYear, today}` for the year arrows and the today / days-left header | `firstYear` = earliest `goal_year` (or the current year); `lastYear` = current year + 1, open for planning |
| `GET /api/goals?year=2027[&kind=yearly]` | Both goal lists | Each goal with its todos and calculated fields (see below). Whole-year goals by id; deadline goals open first, soonest deadline first, completed last |
| `GET /api/goals/{id}` | One goal, same shape | Used to refresh one row after a write |

A goal in these responses:
- `id`, `kind`, `year`, `title`, `startDate`, `daily`, `targetAmount`, `unit` (yearly goals; target can be `null` for a daily check-in), or `deadline` (deadline goals); deadline goals use the `hours` unit
- `loggedAmount`, `todos[] {id, text, done}`, `todosDone`, `todosTotal`
- `pace` for whole-year goals with a target, otherwise `null`: `{percent, pacePercent, diffAmount, perDayNeeded, status}`; `status` is `done`, `not-started`, `ahead`, `on-track` (within 2% of the target or half a unit), `behind` or `missed`
- `due` for deadline goals, otherwise `null`: `{daysLeft, state}`; `state` is `done` (every todo ticked), `upcoming`, `due-today` or `overdue`
- `checkedInToday` indicates an explicit done-today tick; `timeLoggedToday` indicates a positive amount logged today. `streak` is present for daily goals only: `{current, best, loggedToday}`. Daily streaks count the union of logged days and explicit check-ins, ending today or yesterday while today is still open; a missed day makes it `0`

### Goals
| Method and path | Purpose | Notes |
|---|---|---|
| `POST /api/goals` | Add a goal | Body `{kind, year, title, daily, targetAmount?, unit?, deadline?}`. `year` from the first year up to `lastYear`. Yearly: optional target from 0.01 to 9,999,999,999.99 and a unit (up to 24 characters; defaults to `hours`); without a target, `daily` must be `true` (a streak-only goal). Deadline: `deadline` from the start date to 31 Dec of `year`, no target, and logs use hours. Title trimmed, 1–100 characters |
| `PUT /api/goals/{id}` | Edit goal (title, target or deadline, daily) | Body `{title, daily, targetAmount?, unit?, deadline?}` with the same rules for the goal's kind. Returns the goal with fresh calculated fields |
| `DELETE /api/goals/{id}` | Remove goal | Its todos and time logs go with it (`ON DELETE CASCADE`) |

### Todos
| Method and path | Purpose | Notes |
|---|---|---|
| `POST /api/goals/{id}/todos` | Add a todo | Body `{text}`, trimmed, 1–120 characters. Added last |
| `PUT /api/goals/{id}/todos/{todoId}` | Tick, untick or rename | Body `{text, done}` |
| `DELETE /api/goals/{id}/todos/{todoId}` | Remove a todo | |

### Time logs
| Method and path | Purpose | Notes |
|---|---|---|
| `GET /api/goals/{id}/time-logs` | Log list of an expanded goal, newest first | `[{id, loggedOn, amount}]`; the goal supplies the unit |
| `POST /api/goals/{id}/time-logs` | Log an amount | Body `{loggedOn, amount}`. `loggedOn` from the goal's start date to the earlier of today and 31 Dec of its year. Amounts are 0.01–999,999.99 with up to two decimals; when the unit is `hours`, entries must be quarter-hour steps and the day's total must stay ≤ 24. Several entries per day are allowed |
| `DELETE /api/goals/{id}/time-logs/{logId}` | Remove a log entry | |

### Check-ins
Every goal can be explicitly marked done for a day. Daily streaks count both explicit check-ins and days with time logged.
An untargeted yearly goal is still completed using its check-in instead of amount logging.

| Method and path | Purpose | Notes |
|---|---|---|
| `PUT /api/goals/{id}/check-ins/{date}` | Tick a goal as done for a day | Idempotent. `date` from the goal's start date to the earlier of today and 31 Dec of its year. Returns the goal with its updated streak |
| `DELETE /api/goals/{id}/check-ins/{date}` | Untick a goal for a day | Idempotent, same date rules. Returns the goal with its updated streak |

### Goals summary (read-only)
| Method and path | Feeds | Content |
|---|---|---|
| `GET /api/goals/summaries/years/2027` | KPI strip and monthly goal progress panel | `isPartial`; `counts {total, yearly, deadline, completed}`; `todos {done, total}`; `nextDeadline {goalId, title, deadline, daysLeft, state}` or `null`; `time {goals[] {goalId, title, unit, colorIndex}, months[12] {month, isFuture, byGoal[] {goalId, amount}}}`. Per-goal amounts are not combined because units can differ |

`colorIndex` is the goal's position in the list. `byGoal` lists only goals with an amount in that month. The panel's
default month (the current month, December for past years, January for future years) stays in the UI.

### How the Goals page uses it

| UI event | Calls |
|---|---|
| Page open | `GET /goals/years`, then `GET /goals?year={y}` and `GET /goals/summaries/years/{y}` in parallel |
| Year changed | `GET /goals?year={y}`, `GET /goals/summaries/years/{y}` |
| Goal expanded (first time) | `GET /goals/{id}/time-logs` |
| Add a goal | `POST /goals`, then reload the list and the summary; the new goal opens |
| Edit goal, todo added / ticked / removed | The write, then `GET /goals/{id}` for the row and reload the summary |
| Log time, remove a log | The write, then `GET /goals/{id}` (hours, pace, streak), `GET /goals/{id}/time-logs` and the summary |
| Tick / untick "Done today" | `PUT` / `DELETE /goals/{id}/check-ins/{today}`; the response is the refreshed goal |
| Remove goal | `DELETE /goals/{id}`, then reload the list and the summary |

### Goals code

Same layout as Finance, in `com.personal.pgf`:
- `resource/goals/GoalResource` (goals, todos, time logs; `{id: \d+}` so `/goals/years` and `/goals/summaries` are not read as ids) and `GoalSummaryResource`.
- `service/goals/GoalService` (rules, start date, ownership 404s) and `GoalCalculator` (pace, due state, streak: a port of `utils.ts`, covered by `GoalCalculatorTest`); `GoalSummaryService` builds the year summary.
- `repository/goals/GoalRepository`, `GoalTodoRepository`, `GoalTimeLogRepository`, `GoalCheckInRepository` (plain JDBC; the list loads goals, todos, daily-goal log days and check-in days for one year in four queries, not one per goal; streaks are counted in Java from the distinct days).
- `dto/goals/` records named after the OpenAPI schemas; hours as `BigDecimal` with `@DecimalMin("0.25")`, `@DecimalMax("24")` and a quarter-step check.
- Tests: `GoalApiTest` (HTTP contract with the repositories mocked); `DatabaseIntegrationTest` also clears `goal` (cascades) and runs a goal flow on MySQL.

## How the Finance page uses it

| UI event | Calls |
|---|---|
| App start | `GET /categories`, `GET /years` |
| Month shown or changed | `GET /summaries/months/{m}`, `GET /expenses?month={m}`, `GET /other-incomes?month={m}`, in parallel |
| Year changed, including a month change that crosses into another year | `GET /summaries/years/{y}` |
| Any write (add or remove a spend, save salary, add/edit/remove other income, set/clear goal) | The write, then reload the month summary, the year summary and the list that changed |

The Main income card reads `income.main` from the month summary, so it needs no separate `GET`. `GET /main-income/{m}` is there for completeness.

## Mapping to code

Package `com.personal.pgf` in `src/api`:

- `resource/finance/`: `CategoryResource`, `YearResource`, `ExpenseResource`, `MainIncomeResource`, `OtherIncomeResource`,
  `InvestGoalResource`, `SummaryResource`. Month and year path/query values are parsed by `util/Periods`, so a bad
  value is a `400` on field `month` or `year`.
- `service/finance/`: business rules (future-date check, category exists, note trimming, 404s) and all summary calculations
  (`SummaryService`).
- `repository/finance/`: plain JDBC through the Agroal pool (shared `repository/Jdbc` helper), one class per table plus `SummaryRepository`
  for the aggregates. No ORM.
- `dto/finance/`: Java records (`FieldError` and `Problem` stay shared in `dto/`) named after the schema components. Inputs use Bean Validation (`@NotNull`, `@Min`,
  `@NotBlank`, `@Size(max = 255)`).
- `error/ProblemMappers`: turns validation errors, bad JSON, `ApiException` (400/404) and database failures into
  problem+json. A database that can't be reached gives `503`; other SQL errors give `500` and are logged.
- `config/ClockProducer`: a `java.time.Clock` in `app.zone`; tests replace it with a fixed clock (2027-03-15).
