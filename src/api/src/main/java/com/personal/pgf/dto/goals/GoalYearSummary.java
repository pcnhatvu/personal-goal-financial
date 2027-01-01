package com.personal.pgf.dto.goals;

import java.time.LocalDate;
import java.util.List;

/** Goal counts, todos and per-goal monthly amounts for one year. */
public record GoalYearSummary(
        int year,
        boolean isPartial,
        Counts counts,
        TodoCount todos,
        NextDeadline nextDeadline,
        GoalTime time) {

    public record Counts(int total, int yearly, int deadline, int completed) {
    }

    public record TodoCount(int done, int total) {
    }

    public record NextDeadline(long goalId, String title, LocalDate deadline, long daysLeft, String state) {
    }

    public record GoalTime(List<GoalRef> goals, List<GoalMonth> months) {
    }

    /** A goal and its unit; amounts from different goals are never combined. */
    public record GoalRef(long goalId, String title, String unit, int colorIndex) {
    }

    public record GoalMonth(String month, boolean isFuture, List<GoalAmount> byGoal) {
    }

    public record GoalAmount(long goalId, double amount) {
    }
}
