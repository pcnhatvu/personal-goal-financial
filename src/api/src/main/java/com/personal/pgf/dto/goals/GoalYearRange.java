package com.personal.pgf.dto.goals;

import java.time.LocalDate;

/** The years the Goals page can navigate: from the earliest year with a goal up to next year (open for planning). */
public record GoalYearRange(int firstYear, int lastYear, int currentYear, LocalDate today) {
}
