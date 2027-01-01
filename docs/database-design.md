# Database design (MySQL 8)

One MySQL database holds both sections of the app, each in its own tables.

The **Finance** tables cover everything the Finance dashboard mockup needs:
- daily spending by category
- one main income (salary) per month
- many other-income entries per month, each with a note
- a yearly invest goal
- monthly and yearly summaries

It works for any number of years.

The **Goals** tables (see [Goals](#goals)) hold whole-year and deadline goals, with their todos and time logs.

| File | Purpose |
|---|---|
| [`src/api/src/main/resources/db/migration/V1__init_schema.sql`](../src/api/src/main/resources/db/migration/V1__init_schema.sql) (Flyway migration) | Tables, constraints, indexes, the category list and the `v_monthly_summary` view (Finance) |
| [`src/api/src/main/resources/db/migration/V2__goals.sql`](../src/api/src/main/resources/db/migration/V2__goals.sql) (Flyway migration) | Goals tables, constraints and indexes |
| [`database/mysql/queries.sql`](../database/mysql/queries.sql) | The read queries behind each part of the Finance and Goals pages |

Target version: **MySQL 8.0.19 or newer**. `CHECK` constraints are enforced from 8.0.16, and the `AS new` upsert syntax needs 8.0.19. MySQL 8.4 LTS is recommended.

## Entity relationship

```mermaid
erDiagram
    category ||--o{ expense : "classifies"
    category {
        VARCHAR code PK "eat, move, invest, mandatory, incurred, others"
        VARCHAR label UK
        VARCHAR hint
        BOOLEAN is_fixed "Mandatory and Invest"
        TINYINT sort_order UK
    }
    expense {
        BIGINT id PK
        DATE spent_on
        BIGINT amount "VND, > 0"
        VARCHAR category_code FK
        VARCHAR note "optional"
    }
    main_income {
        SMALLINT income_year PK
        TINYINT income_month PK "1-12"
        BIGINT amount "VND, >= 0"
    }
    other_income {
        BIGINT id PK
        DATE received_on
        BIGINT amount "VND, > 0"
        VARCHAR note "required"
    }
    invest_goal {
        SMALLINT goal_year PK
        BIGINT amount "VND, > 0"
    }
```

Every table except `category` also has `created_at` and `updated_at`, stored as `DATETIME`. `TIMESTAMP` stops working after 2038.

`main_income`, `other_income` and `invest_goal` have no foreign keys. They are linked to the rest only by date or year, through the `v_monthly_summary` view.

## Tables

| Table | One row per | Key rules | UI |
|---|---|---|---|
| `category` | spending category (6 fixed rows) | Code is the primary key and matches the UI's `CategoryId` | Category chips, donut chart, year table rows |
| `expense` | spend you log | `amount > 0`; category must exist; note is optional | Log a spend, Transactions, Daily spending chart |
| `main_income` | month | Primary key `(income_year, income_month)`, so only one salary per month | Main income card |
| `other_income` | income entry | `amount > 0`; `note` must not be blank; can be edited or deleted by `id` | Other income card |
| `invest_goal` | year | Primary key `goal_year`; no row means no goal is set | "Invested in {year}" tile |

The `v_monthly_summary` view returns one row per month that has any data, with these columns:
- `main_income`, `other_income`, `total_income`
- `spent`, `invested`, `left_over`

The KPI strip and the year table use it. As in the UI, `left_over` counts Invest as spending.

## Design decisions

- **Money is `BIGINT` in whole VND.** VND has no minor unit, so integers are exact and simple. In Java, map them to `long`. Never use `FLOAT` or `DOUBLE` for money.
- **Dates are `DATE`, without time or time zone.** A spend belongs to the calendar day you pick in the form. This matches the UI's `YYYY-MM-DD` strings.
- **Main income is keyed by year and month, not by a date.** This makes "one salary per month" a primary-key rule. Saving uses an upsert:
  `INSERT ... AS new ON DUPLICATE KEY UPDATE amount = new.amount`.
  The invest goal uses the same pattern.
- **Categories live in a lookup table, keyed by code.** A foreign key stops unknown categories. Readable codes such as `eat` keep the API and the UI the same with no ID mapping. To add a category, insert a row.
- **Totals are calculated from the rows, not stored.** Monthly and yearly figures come from `v_monthly_summary` and the queries in `queries.sql`. One person's data adds up to a few thousand rows a year, so this stays fast. Nothing can drift out of sync.
- **Indexes fit date-range filtering.**
  - `expense (spent_on, category_code, amount)` covers the month and year scans and the category totals, so the table rows are not read.
  - `other_income (received_on, amount)` does the same for the income card.
  - Queries filter with `spent_on >= :start AND spent_on < :next_start` so these indexes are used.
- **Rows are deleted for real (hard delete).** The UI has no undo or history yet. If you want history later, add `deleted_at` and filter it out.
- **`utf8mb4`** so Vietnamese notes (for example `Phở`) are stored correctly.

## Dashboard features and where their data comes from

| UI | Write | Read |
|---|---|---|
| Log a spend | `INSERT INTO expense` | — |
| Transactions (remove) | `DELETE FROM expense WHERE id = ?` | Month range on `expense` |
| Main income (save) | Upsert `main_income` | `main_income` by year and month |
| Other income (add, edit, remove) | `INSERT`, `UPDATE`, `DELETE` on `other_income` | Month range on `other_income` |
| Invest goal (set, edit, clear) | Upsert or `DELETE` on `invest_goal` | `invest_goal` by year |
| KPI strip | — | `v_monthly_summary` for the month; summed over the year plus `invest_goal` |
| Daily spending chart | — | `expense` grouped by day and category |
| By category (donut) | — | `category LEFT JOIN expense` for the month |
| Year table | — | `expense` grouped by category and month, plus `v_monthly_summary` |
| Year arrows | — | Earliest year with any data |

The comparison with the previous month (including the first-N-days rule) and the daily average are calculated by the app from the month's expense rows.

## Goals

The Goals tables are added by `V2__goals.sql`. They share no keys with the Finance tables.

```mermaid
erDiagram
    goal ||--o{ goal_todo : "has"
    goal ||--o{ goal_time_log : "has"
    goal ||--o{ goal_check_in : "has"
    goal {
        BIGINT id PK
        VARCHAR kind "yearly or deadline"
        VARCHAR title "1-100 chars"
        DATE start_date "the day it was added"
        SMALLINT goal_year "generated: YEAR(start_date)"
        BOOLEAN is_daily "track a day streak"
        DECIMAL target_amount "yearly only, optional"
        VARCHAR target_unit "custom yearly unit; legacy goals default to hours"
        DATE deadline "deadline only, same year"
    }
    goal_todo {
        BIGINT id PK
        BIGINT goal_id FK
        VARCHAR text "1-120 chars"
        BOOLEAN is_done
    }
    goal_time_log {
        BIGINT id PK
        BIGINT goal_id FK
        DATE logged_on
        DECIMAL amount "logged toward the goal in its unit"
    }
    goal_check_in {
        BIGINT goal_id PK, FK
        DATE done_on PK "ticked done"
    }
```

| Table | One row per | Key rules | UI |
|---|---|---|---|
| `goal` | goal | `kind` is `yearly` (no `deadline`; `target_amount` optional only when `is_daily`) or `deadline` (needs `deadline` on or after `start_date` in the same year, no `target_amount`); title not blank | Goal list rows, "Add a goal" form, Edit goal |
| `goal_todo` | todo | Text not blank; deleted with its goal | Todo list in an expanded goal; "X of Y todos" |
| `goal_time_log` | amount entry | Positive amount up to 999,999.99; hours retain quarter-step and 24-hour daily limits; several entries per day allowed; deleted with its goal | Log amount, progress log, monthly progress panel, streaks |
| `goal_check_in` | day ticked done | Primary key `(goal_id, done_on)`, so a day is ticked once; only for check-in goals (daily, yearly, no `target_amount`), checked by the API; deleted with its goal | "Done today" box and the streak of a check-in goal |

### Goals design decisions

- **One `goal` table with a `kind` column**, not a table per kind. Both kinds share the title, start date, daily flag, todos and logs; only one column differs (`target_amount` or `deadline`). Yearly goals can set a target unit (default `hours`); deadline goals use hours. A `CHECK` makes sure a deadline goal has a deadline and no target, and a yearly goal no deadline; `target_amount` may be empty only for a daily yearly goal, which then tracks just its streak.
- **`goal_year` is a stored generated column** from `start_date`, so a goal always belongs to the year it starts in and the page can filter and index by year directly.
- **Amounts are `DECIMAL(12,2)`**, mapped to `BigDecimal` in Java. Hour-based goals retain quarter-hour increments and the 24-hour daily cap; custom units allow two decimal places.
- **Todos and logs are deleted with their goal** (`ON DELETE CASCADE`), so removing a goal is one `DELETE`.
- **Progress, pace, status and streaks are calculated, not stored.** Logged amounts, todo counts, monthly amounts and streaks come from the rows (see the Goals queries in `queries.sql`). Amounts from different units are displayed separately, never added together.
- **Streaks count distinct days.** The current streak is the run of consecutive logged days ending today, or yesterday while today is still open; otherwise it is 0. The best streak is the longest run. A missed day starts the count again from 1.
- **Check-ins are their own table**, not zero-value logs: a check-in goal has no target, and `goal_time_log` keeps its `amount > 0` rule. A check-in goal's streak counts `done_on` days; other daily goals count `logged_on` days.
- **Rules the database cannot check are checked by the API:** a log date must be between the goal's `start_date` and 31 December of its year, and not in the future.
- **Indexes:** `goal (goal_year, kind)` for the year list; `goal_time_log (goal_id, logged_on, amount)` covers totals, month totals and streaks; `goal_todo (goal_id, is_done)` covers todo counts.

### Goals page and where its data comes from

| UI | Write | Read |
|---|---|---|
| Add a goal | `INSERT INTO goal` (+ `goal_todo` rows for a deadline goal) | — |
| Edit goal (title, target or deadline, daily) | `UPDATE goal` | — |
| Remove goal | `DELETE FROM goal WHERE id = ?` (cascades) | — |
| Todos (add, tick, edit, remove) | `INSERT`, `UPDATE`, `DELETE` on `goal_todo` | `goal_todo` by goal |
| Log time, remove a log | `INSERT`, `DELETE` on `goal_time_log` | `goal_time_log` by goal, newest first |
| Tick / untick "Done today" (check-in goal) | `INSERT IGNORE`, `DELETE` on `goal_check_in` | `goal_check_in` days by goal |
| Goal list rows | — | `goal` by `goal_year`, with summed hours and todo counts |
| Streak badge and details | — | Distinct `logged_on` days per daily goal (gaps and islands) |
| Monthly goal progress | — | `goal_time_log` grouped by goal and month (check-in goals left out; units stay separate) |
| KPI strip | — | Calculated by the app from the goal list |
| Year arrows | — | `MIN(goal_year)` |

## Adding users later

The app has a single user today. To support several users:
1. Add an `app_user` table.
2. Add a `user_id` foreign key to `expense`, `other_income`, `main_income`, `invest_goal` and `goal`. `goal_todo` and `goal_time_log` belong to a user through their goal.
3. Make it the first column of each primary key, unique key and index. For example, `main_income` becomes `(user_id, income_year, income_month)`.

`category` stays shared. The goal index becomes `(user_id, goal_year, kind)`.

## Connection and migrations

`api` is set up to connect (see `application.properties` and `../src/api/.env`):
- `quarkus-jdbc-mysql` and `quarkus-agroal` provide the connection pool. It is configured by `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and `DB_POOL_MAX`.
- `quarkus-flyway` with `flyway-mysql` applies `db/migration/V*.sql` when `DB_MIGRATE_AT_START=true`. This is off by default, so the API starts without a database.
- Dev Services is off, so Quarkus does not try to start a MySQL container (that needs Docker).

## Next steps

The Finance REST endpoints in [api-design.md](api-design.md) are implemented and tested against MySQL 8.4 (`DatabaseIntegrationTest`). The Goals endpoints ("Goals endpoints" in api-design.md) are implemented on the V2 tables. `DatabaseIntegrationTest` has a goal flow too; it has not been run against MySQL yet.

1. Create the MySQL database and user. Set the `DB_*` variables and `DB_MIGRATE_AT_START=true`.
2. Start the API and verify its Finance and Goals endpoints.
3. The UI uses the API when available and falls back to its generated sample data when it cannot connect.
