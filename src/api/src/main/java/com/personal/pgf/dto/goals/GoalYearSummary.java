package com.personal.pgf.dto.goals;

import java.time.LocalDate;
import java.util.List;

/** Goals KPI strip and the two "Time on ... goals" panels for one year. */
public record GoalYearSummary(
        int year,
        boolean isPartial,
        Counts counts,
        Hours hours,
        TodoCount todos,
        NextDeadline nextDeadline,
        Time time) {

    public record Counts(int total, int yearly, int deadline, int completed) {
    }

    /** Whole-year goals only; {@code percent} is null when nothing is planned. */
    public record Hours(double logged, int planned, Double percent) {
    }

    public record TodoCount(int done, int total) {
    }

    public record NextDeadline(long goalId, String title, LocalDate deadline, long daysLeft, String state) {
    }

    public record Time(GoalTime yearly, GoalTime deadline) {
    }

    public record GoalTime(List<GoalRef> goals, List<GoalMonth> months) {
    }

    /** {@code colorIndex} is the goal's position in its list; the UI picks the chart colour from it. */
    public record GoalRef(long goalId, String title, int colorIndex) {
    }

    public record GoalMonth(String month, boolean isFuture, double total, List<GoalHours> byGoal) {
    }

    public record GoalHours(long goalId, double hours) {
    }
}
