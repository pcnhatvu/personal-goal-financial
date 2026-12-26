-- Personal Goal Financial: Goals section (goals, their todos and time logs) for MySQL 8.0.19+.
-- Same database as the finance tables in V1, separate tables. Applied by Flyway after V1;
-- never edit it once it has run against a database, add a V3__... file instead.
-- See docs/database-design.md, "Goals".

-- ---------------------------------------------------------------------------
-- Goals. One table for both kinds (a kind column plus kind-specific nullable columns):
--   yearly   - for the whole year, with an optional time budget (target_hours), e.g. read 365 hours in 2027,
--   deadline - done when every todo is done, by a date (deadline)
-- A goal belongs to one year: the year of its start date. A deadline goal's deadline is in that year too.
-- ---------------------------------------------------------------------------
CREATE TABLE goal (
  id            BIGINT        NOT NULL AUTO_INCREMENT,
  kind          VARCHAR(10)   NOT NULL,
  title         VARCHAR(100)  NOT NULL,
  -- The day the goal was added (1 January when it was added for another year). Pace and log dates start here.
  start_date    DATE          NOT NULL,
  goal_year     SMALLINT      AS (YEAR(start_date)) STORED NOT NULL,
  -- "Do it daily": the UI shows the current and best streak of consecutive days with time logged
  is_daily      BOOLEAN       NOT NULL DEFAULT FALSE,
  target_hours  SMALLINT      NULL,  -- yearly goals only, optional
  deadline      DATE          NULL,  -- deadline goals only
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT pk_goal PRIMARY KEY (id),
  CONSTRAINT ck_goal_kind CHECK (kind IN ('yearly', 'deadline')),
  CONSTRAINT ck_goal_title CHECK (CHAR_LENGTH(TRIM(title)) > 0),
  CONSTRAINT ck_goal_start_year CHECK (YEAR(start_date) BETWEEN 2000 AND 2999),
  CONSTRAINT ck_goal_kind_fields CHECK (
    (kind = 'yearly'   AND deadline IS NULL AND (target_hours IS NOT NULL OR is_daily)) OR
    (kind = 'deadline' AND deadline IS NOT NULL AND target_hours IS NULL)
  ),
  -- 8,784 hours = every hour of a leap year
  CONSTRAINT ck_goal_target_hours CHECK (target_hours BETWEEN 1 AND 8784),
  CONSTRAINT ck_goal_deadline CHECK (deadline >= start_date AND YEAR(deadline) = YEAR(start_date))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- The Goals page loads one year at a time; also gives the earliest year for the "previous year" arrow.
CREATE INDEX ix_goal_year ON goal (goal_year, kind);

-- ---------------------------------------------------------------------------
-- Todos of a goal, shown in the order they were added (by id). Removed with their goal.
-- ---------------------------------------------------------------------------
CREATE TABLE goal_todo (
  id          BIGINT        NOT NULL AUTO_INCREMENT,
  goal_id     BIGINT        NOT NULL,
  text        VARCHAR(120)  NOT NULL,
  is_done     BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT pk_goal_todo PRIMARY KEY (id),
  CONSTRAINT fk_goal_todo_goal FOREIGN KEY (goal_id) REFERENCES goal (id) ON DELETE CASCADE,
  CONSTRAINT ck_goal_todo_text CHECK (CHAR_LENGTH(TRIM(text)) > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE INDEX ix_goal_todo_goal ON goal_todo (goal_id, is_done);

-- ---------------------------------------------------------------------------
-- Time spent on a goal ("Log time"), any kind. A day can have several entries.
-- Hours are quarter hours from 0.25 to 24. Removed with their goal.
-- The API checks that logged_on is between the goal's start_date and 31 December of its year
-- and not in the future (rules across tables or on today's date cannot be CHECK constraints).
-- ---------------------------------------------------------------------------
CREATE TABLE goal_time_log (
  id          BIGINT        NOT NULL AUTO_INCREMENT,
  goal_id     BIGINT        NOT NULL,
  logged_on   DATE          NOT NULL,
  hours       DECIMAL(4,2)  NOT NULL,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT pk_goal_time_log PRIMARY KEY (id),
  CONSTRAINT fk_goal_time_log_goal FOREIGN KEY (goal_id) REFERENCES goal (id) ON DELETE CASCADE,
  CONSTRAINT ck_goal_time_log_hours CHECK (hours > 0 AND hours <= 24 AND hours * 4 = FLOOR(hours * 4))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- Per-goal totals, month totals and streaks read (goal_id, logged_on, hours) from the index alone.
-- It also serves the foreign key, so no separate goal_id index is needed.
CREATE INDEX ix_goal_time_log_goal_day ON goal_time_log (goal_id, logged_on, hours);

-- ---------------------------------------------------------------------------
-- "Done today" ticks of a check-in goal: a daily whole-year goal without target_hours.
-- One row per goal and day; no hours. Its streak is counted from these days instead of the time log.
-- The API checks the goal kind and that done_on is between start_date and min(today, 31 December).
-- ---------------------------------------------------------------------------
CREATE TABLE goal_check_in (
  goal_id     BIGINT    NOT NULL,
  done_on     DATE      NOT NULL,
  created_at  DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_goal_check_in PRIMARY KEY (goal_id, done_on),
  CONSTRAINT fk_goal_check_in_goal FOREIGN KEY (goal_id) REFERENCES goal (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;
