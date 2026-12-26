-- Personal Goal Financial: initial schema for MySQL 8.0.19+ (CHECK constraints from 8.0.16, upsert "AS new" alias from 8.0.19).
-- Applied by Flyway (quarkus-flyway). Never edit it once it has run against a database;
-- add a new V2__... file instead.
-- Amounts are whole VND (VND has no minor unit), stored as BIGINT.
-- Audit columns are DATETIME, not TIMESTAMP: TIMESTAMP stops working after 2038.
-- This is a single-user app, so there is no user table yet.
-- See docs/database-design.md, "Adding users later".

-- ---------------------------------------------------------------------------
-- Spending categories: reference data, seeded below. Codes match the UI's CategoryId.
-- ---------------------------------------------------------------------------
CREATE TABLE category (
  code        VARCHAR(20)  NOT NULL,
  label       VARCHAR(50)  NOT NULL,
  hint        VARCHAR(100) NOT NULL,
  -- TRUE for planned or fixed outflows (Mandatory, Invest); the "Day-to-day" chart view hides them
  is_fixed    BOOLEAN      NOT NULL DEFAULT FALSE,
  sort_order  TINYINT      NOT NULL,
  CONSTRAINT pk_category PRIMARY KEY (code),
  CONSTRAINT uq_category_label UNIQUE (label),
  CONSTRAINT uq_category_sort UNIQUE (sort_order)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------------
-- Daily spending, entered through "Log a spend"
-- ---------------------------------------------------------------------------
CREATE TABLE expense (
  id             BIGINT       NOT NULL AUTO_INCREMENT,
  spent_on       DATE         NOT NULL,
  amount         BIGINT       NOT NULL,
  category_code  VARCHAR(20)  NOT NULL,
  note           VARCHAR(255) NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT pk_expense PRIMARY KEY (id),
  CONSTRAINT fk_expense_category FOREIGN KEY (category_code) REFERENCES category (code),
  CONSTRAINT ck_expense_amount CHECK (amount > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- Date-range scans for a month or a year (daily chart, transaction list, year table).
-- The index also covers category and amount, so totals are read from the index alone.
CREATE INDEX ix_expense_spent_on ON expense (spent_on, category_code, amount);

-- ---------------------------------------------------------------------------
-- Main income: one salary per month
-- ---------------------------------------------------------------------------
CREATE TABLE main_income (
  income_year   SMALLINT  NOT NULL,
  income_month  TINYINT   NOT NULL,  -- 1 to 12
  amount        BIGINT    NOT NULL,
  created_at    DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT pk_main_income PRIMARY KEY (income_year, income_month),
  CONSTRAINT ck_main_income_month CHECK (income_month BETWEEN 1 AND 12),
  CONSTRAINT ck_main_income_year CHECK (income_year BETWEEN 2000 AND 2999),
  CONSTRAINT ck_main_income_amount CHECK (amount >= 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------------
-- Other income: any number per month. Each entry needs a note and can be edited or removed.
-- ---------------------------------------------------------------------------
CREATE TABLE other_income (
  id           BIGINT       NOT NULL AUTO_INCREMENT,
  received_on  DATE         NOT NULL,
  amount       BIGINT       NOT NULL,
  note         VARCHAR(255) NOT NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT pk_other_income PRIMARY KEY (id),
  CONSTRAINT ck_other_income_amount CHECK (amount > 0),
  CONSTRAINT ck_other_income_note CHECK (CHAR_LENGTH(TRIM(note)) > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE INDEX ix_other_income_received_on ON other_income (received_on, amount);

-- ---------------------------------------------------------------------------
-- Invest goal: at most one per year. A year with no row has no goal set.
-- ---------------------------------------------------------------------------
CREATE TABLE invest_goal (
  goal_year   SMALLINT  NOT NULL,
  amount      BIGINT    NOT NULL,
  created_at  DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT pk_invest_goal PRIMARY KEY (goal_year),
  CONSTRAINT ck_invest_goal_year CHECK (goal_year BETWEEN 2000 AND 2999),
  CONSTRAINT ck_invest_goal_amount CHECK (amount > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
INSERT INTO category (code, label, hint, is_fixed, sort_order) VALUES
  ('eat',       'Eat',       'Meals, coffee, groceries',          FALSE, 1),
  ('move',      'Move',      'Grab, fuel, parking, tickets',      FALSE, 2),
  ('invest',    'Invest',    'Funds, stocks, gold, savings',      TRUE,  3),
  ('mandatory', 'Mandatory', 'Rent, utilities, phone, insurance', TRUE,  4),
  ('incurred',  'Incurred',  'Unplanned: repairs, doctor, gifts', FALSE, 5),
  ('others',    'Others',    'Everything else',                   FALSE, 6);

-- ---------------------------------------------------------------------------
-- Monthly summary: one row for each month that has any income or spending.
-- Feeds the KPI strip and the year table. Invest counts as spending in left_over.
-- ---------------------------------------------------------------------------
CREATE VIEW v_monthly_summary AS
WITH months AS (
  SELECT income_year AS y, income_month AS m FROM main_income
  UNION SELECT YEAR(received_on), MONTH(received_on) FROM other_income
  UNION SELECT YEAR(spent_on), MONTH(spent_on) FROM expense
),
spend AS (
  SELECT YEAR(spent_on) AS y, MONTH(spent_on) AS m,
         SUM(amount) AS spent,
         SUM(CASE WHEN category_code = 'invest' THEN amount ELSE 0 END) AS invested
  FROM expense
  GROUP BY YEAR(spent_on), MONTH(spent_on)
),
other_sum AS (
  SELECT YEAR(received_on) AS y, MONTH(received_on) AS m, SUM(amount) AS other_income
  FROM other_income
  GROUP BY YEAR(received_on), MONTH(received_on)
)
SELECT
  months.y                                                  AS summary_year,
  months.m                                                  AS summary_month,
  COALESCE(mi.amount, 0)                                    AS main_income,
  COALESCE(other_sum.other_income, 0)                           AS other_income,
  COALESCE(mi.amount, 0) + COALESCE(other_sum.other_income, 0)  AS total_income,
  COALESCE(spend.spent, 0)                                  AS spent,
  COALESCE(spend.invested, 0)                               AS invested,
  COALESCE(mi.amount, 0) + COALESCE(other_sum.other_income, 0) - COALESCE(spend.spent, 0) AS left_over
FROM months
LEFT JOIN main_income mi ON mi.income_year = months.y AND mi.income_month = months.m
LEFT JOIN other_sum      ON other_sum.y = months.y AND other_sum.m = months.m
LEFT JOIN spend          ON spend.y = months.y AND spend.m = months.m;
