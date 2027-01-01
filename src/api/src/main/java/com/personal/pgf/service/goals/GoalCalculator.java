package com.personal.pgf.service.goals;

import com.personal.pgf.dto.goals.DeadlineDue;
import com.personal.pgf.dto.goals.Streak;
import com.personal.pgf.dto.goals.YearlyPace;

import java.time.LocalDate;
import java.util.List;

import static java.time.temporal.ChronoUnit.DAYS;

/** Pace, deadline state and streaks of goals. Same rules as the UI's src/ui/src/goals/utils.ts. */
public final class GoalCalculator {

    private GoalCalculator() {
    }

    /** Progress of a whole-year goal; the pace runs from the start date to 31 December, both days included. */
    public static YearlyPace yearlyPace(LocalDate startDate, int year, double targetAmount, double logged, LocalDate today) {
        LocalDate end = LocalDate.of(year, 12, 31);
        long total = DAYS.between(startDate, end) + 1;
        long elapsed = Math.min(total, Math.max(0, DAYS.between(startDate, today) + 1));
        double expected = targetAmount * elapsed / total;
        double diff = logged - expected;
        double left = Math.max(0, targetAmount - logged);
        // Days still available to log, today included.
        long daysLeft = today.isAfter(end) ? 0 : today.isBefore(startDate) ? total : DAYS.between(today, end) + 1;

        // Within 2% of the target (or half a unit) counts as on track.
        double tolerance = Math.max(0.5, targetAmount * 0.02);
        String status;
        if (logged >= targetAmount) {
            status = "done";
        } else if (today.isAfter(end)) {
            status = "missed";
        } else if (today.isBefore(startDate)) {
            status = "not-started";
        } else if (diff > tolerance) {
            status = "ahead";
        } else if (diff >= -tolerance) {
            status = "on-track";
        } else {
            status = "behind";
        }
        return new YearlyPace(
                round1(logged * 100 / targetAmount),
                round1(elapsed * 100.0 / total),
                round2(diff),
                left > 0 && daysLeft > 0 ? round2(left / daysLeft) : 0,
                status);
    }

    /** A deadline goal is done when it has todos and all are ticked. */
    public static DeadlineDue deadlineDue(LocalDate deadline, int todosDone, int todosTotal, LocalDate today) {
        long daysLeft = DAYS.between(today, deadline);
        String state = todosTotal > 0 && todosDone == todosTotal ? "done"
                : daysLeft < 0 ? "overdue"
                : daysLeft == 0 ? "due-today"
                : "upcoming";
        return new DeadlineDue(daysLeft, state);
    }

    /**
     * Streak from distinct days with time logged or explicitly checked in, oldest first. The current run counts
     * while its last day is today or yesterday (today is still open); after a missed day it is 0.
     */
    public static Streak streak(List<LocalDate> days, LocalDate today) {
        int best = 0;
        int run = 0;
        LocalDate previous = null;
        for (LocalDate day : days) {
            if (day.isAfter(today)) {
                break;
            }
            run = previous != null && DAYS.between(previous, day) == 1 ? run + 1 : 1;
            best = Math.max(best, run);
            previous = day;
        }
        int current = previous != null && DAYS.between(previous, today) <= 1 ? run : 0;
        return new Streak(current, best, today.equals(previous));
    }

    static double round1(double value) {
        return Math.round(value * 10) / 10.0;
    }

    static double round2(double value) {
        return Math.round(value * 100) / 100.0;
    }
}
