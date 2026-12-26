-- Example read queries behind each part of the dashboard (MySQL 8).
-- The API would pass the values below as bind parameters.
-- Date filters use half-open ranges (>= start AND < next start) so the spent_on and
-- received_on indexes are used.

SET @year = 2027, @month = 1;
SET @month_start = MAKEDATE(@year, 1) + INTERVAL (@month - 1) MONTH;
SET @next_month_start = @month_start + INTERVAL 1 MONTH;
SET @year_start = MAKEDATE(@year, 1);
SET @next_year_start = MAKEDATE(@year + 1, 1);

-- KPI strip, month tiles: Income (main + other), Spent, Left over
SELECT main_income, other_income, total_income, spent, left_over
FROM v_monthly_summary
WHERE summary_year = @year AND summary_month = @month;

-- KPI strip, year tiles: "Left over in {year}" and "Invested in {year}" with goal progress
SELECT
  @year                                              AS summary_year,
  COALESCE(SUM(s.total_income), 0)                   AS income,
  COALESCE(SUM(s.spent), 0)                          AS spent,
  COALESCE(SUM(s.left_over), 0)                      AS left_over,
  COALESCE(SUM(s.invested), 0)                       AS invested,
  g.amount                                           AS invest_goal,
  ROUND(100 * COALESCE(SUM(s.invested), 0) / g.amount, 1) AS goal_percent
FROM (SELECT @year AS y) AS sel
LEFT JOIN v_monthly_summary s ON s.summary_year = sel.y
LEFT JOIN invest_goal g       ON g.goal_year = sel.y
GROUP BY g.amount;

-- Transactions list for the month, newest first
SELECT id, spent_on, amount, category_code, note
FROM expense
WHERE spent_on >= @month_start AND spent_on < @next_month_start
ORDER BY spent_on DESC, id DESC;

-- Daily spending chart: one row per day and category
SELECT spent_on, category_code, SUM(amount) AS total
FROM expense
WHERE spent_on >= @month_start AND spent_on < @next_month_start
GROUP BY spent_on, category_code
ORDER BY spent_on, category_code;

-- By category (donut) for the month, all six categories including those at zero
SELECT c.code, c.label, COALESCE(SUM(e.amount), 0) AS total
FROM category c
LEFT JOIN expense e
  ON e.category_code = c.code AND e.spent_on >= @month_start AND e.spent_on < @next_month_start
GROUP BY c.code, c.label, c.sort_order
ORDER BY c.sort_order;

-- Other income card for the month
SELECT id, received_on, amount, note
FROM other_income
WHERE received_on >= @month_start AND received_on < @next_month_start
ORDER BY received_on, id;

-- Year table: spending by category for each month (the UI pivots the 12 months into columns)
SELECT category_code, MONTH(spent_on) AS month, SUM(amount) AS total
FROM expense
WHERE spent_on >= @year_start AND spent_on < @next_year_start
GROUP BY category_code, MONTH(spent_on)
ORDER BY category_code, month;

-- Earliest year with any data (the limit for the "previous year" arrow)
SELECT LEAST(
  COALESCE((SELECT MIN(income_year) FROM main_income), YEAR(CURDATE())),
  COALESCE((SELECT YEAR(MIN(received_on)) FROM other_income), YEAR(CURDATE())),
  COALESCE((SELECT YEAR(MIN(spent_on)) FROM expense), YEAR(CURDATE()))
) AS first_year;

-- ===========================================================================
-- Goals page (tables from V2__goals.sql)
-- ===========================================================================
SET @today = CURDATE();

-- Goal list for the year: each goal with its logged hours and todo counts.
-- The app works out pace status, days left and the KPI strip from these rows.
SELECT
  g.id, g.kind, g.title, g.start_date, g.is_daily, g.target_hours, g.deadline,
  COALESCE(l.logged_hours, 0)  AS logged_hours,
  COALESCE(t.todo_total, 0)    AS todo_total,
  COALESCE(t.todo_done, 0)     AS todo_done
FROM goal g
LEFT JOIN (
  SELECT goal_id, SUM(hours) AS logged_hours FROM goal_time_log GROUP BY goal_id
) l ON l.goal_id = g.id
LEFT JOIN (
  SELECT goal_id, COUNT(*) AS todo_total, SUM(is_done) AS todo_done FROM goal_todo GROUP BY goal_id
) t ON t.goal_id = g.id
WHERE g.goal_year = @year
ORDER BY g.kind DESC, g.deadline, g.id;  -- yearly first, then deadlines soonest first

-- Expanded goal: its todos and its time log (newest first; the UI shows the latest 10)
SET @goal_id = 1;
SELECT id, text, is_done FROM goal_todo WHERE goal_id = @goal_id ORDER BY id;
SELECT id, logged_on, hours FROM goal_time_log WHERE goal_id = @goal_id ORDER BY logged_on DESC, id DESC;

-- "Time on whole-year goals" / "Time on deadline goals": hours per goal and month
-- (the UI adds them up for the 12 month bars and splits the selected month into the donut)
SELECT g.kind, g.id AS goal_id, MONTH(l.logged_on) AS month, SUM(l.hours) AS hours
FROM goal g
JOIN goal_time_log l ON l.goal_id = g.id
WHERE g.goal_year = @year
GROUP BY g.kind, g.id, MONTH(l.logged_on)
ORDER BY g.kind, g.id, month;

-- Daily goals: current and best streak (gaps and islands).
-- Consecutive days share the same "logged_on minus row number" value, so each group is one run.
-- The current streak is the run ending today, or yesterday while today is not logged yet; otherwise 0.
WITH days AS (
  SELECT DISTINCT l.goal_id, l.logged_on
  FROM goal g
  JOIN goal_time_log l ON l.goal_id = g.id
  WHERE g.goal_year = @year AND g.is_daily AND l.logged_on <= @today
),
runs AS (
  SELECT goal_id, COUNT(*) AS run_length, MAX(logged_on) AS last_day
  FROM (
    SELECT goal_id, logged_on,
           DATE_SUB(logged_on, INTERVAL ROW_NUMBER() OVER (PARTITION BY goal_id ORDER BY logged_on) DAY) AS island
    FROM days
  ) AS d
  GROUP BY goal_id, island
)
SELECT
  goal_id,
  COALESCE(MAX(CASE WHEN last_day >= @today - INTERVAL 1 DAY THEN run_length END), 0) AS current_streak,
  MAX(run_length)                                                                    AS best_streak,
  MAX(last_day) = @today                                                             AS logged_today
FROM runs
GROUP BY goal_id;

-- Earliest year with any goal (the limit for the "previous year" arrow on the Goals page)
SELECT COALESCE(MIN(goal_year), YEAR(CURDATE())) AS first_year FROM goal;