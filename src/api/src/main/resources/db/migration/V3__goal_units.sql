-- Allow yearly goals and their logs to use a custom unit. Existing values remain hours.
ALTER TABLE goal
  DROP CHECK ck_goal_kind_fields,
  DROP CHECK ck_goal_target_hours,
  CHANGE COLUMN target_hours target_amount DECIMAL(12,2) NULL,
  ADD COLUMN target_unit VARCHAR(24) NOT NULL DEFAULT 'hours' AFTER target_amount,
  ADD CONSTRAINT ck_goal_kind_fields CHECK (
    (kind = 'yearly' AND deadline IS NULL AND (target_amount IS NOT NULL OR is_daily)) OR
    (kind = 'deadline' AND deadline IS NOT NULL AND target_amount IS NULL)
  ),
  ADD CONSTRAINT ck_goal_target_amount CHECK (target_amount IS NULL OR target_amount > 0);

ALTER TABLE goal_time_log
  DROP CHECK ck_goal_time_log_hours,
  CHANGE COLUMN hours amount DECIMAL(12,2) NOT NULL,
  ADD CONSTRAINT ck_goal_time_log_amount CHECK (amount > 0);
