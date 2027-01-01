package com.personal.pgf.service.goals;

import com.personal.pgf.dto.goals.DeadlineDue;
import com.personal.pgf.dto.goals.Streak;
import com.personal.pgf.dto.goals.YearlyPace;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class GoalCalculatorTest {

    private static final LocalDate TODAY = LocalDate.of(2027, 3, 15);
    private static final LocalDate JAN_1 = LocalDate.of(2027, 1, 1);

    @Test
    void yearlyPaceFollowsTheShareOfTheYearElapsed() {
        // 74 of 365 days elapsed (1 Jan to 15 Mar), so 74 of 365 hours are expected.
        YearlyPace onTrack = GoalCalculator.yearlyPace(JAN_1, 2027, 365, 74, TODAY);
        assertEquals(new YearlyPace(20.3, 20.3, 0, 1, "on-track"), onTrack);

        YearlyPace behind = GoalCalculator.yearlyPace(JAN_1, 2027, 365, 50, TODAY);
        assertEquals("behind", behind.status());
        assertEquals(-24, behind.diffAmount());
        assertEquals(1.08, behind.perDayNeeded()); // 315 hours over the 292 days left

        assertEquals("ahead", GoalCalculator.yearlyPace(JAN_1, 2027, 365, 90, TODAY).status());
        assertEquals("done", GoalCalculator.yearlyPace(JAN_1, 2027, 365, 365, TODAY).status());
        assertEquals(0, GoalCalculator.yearlyPace(JAN_1, 2027, 365, 400, TODAY).perDayNeeded());
        assertEquals("missed", GoalCalculator.yearlyPace(LocalDate.of(2026, 1, 1), 2026, 100, 10, TODAY).status());
        assertEquals("not-started", GoalCalculator.yearlyPace(LocalDate.of(2028, 1, 1), 2028, 100, 0, TODAY).status());
    }

    @Test
    void paceStartsOnTheStartDate() {
        // Added today: one day of 292 elapsed.
        YearlyPace pace = GoalCalculator.yearlyPace(TODAY, 2027, 292, 0, TODAY);
        assertEquals(0.3, pace.pacePercent());
        assertEquals(-1, pace.diffAmount());
        assertEquals("on-track", pace.status()); // 1 hour behind is within 2% of the target
    }

    @Test
    void deadlineStateComesFromTodosAndDate() {
        assertEquals(new DeadlineDue(5, "upcoming"), GoalCalculator.deadlineDue(TODAY.plusDays(5), 1, 3, TODAY));
        assertEquals(new DeadlineDue(0, "due-today"), GoalCalculator.deadlineDue(TODAY, 0, 1, TODAY));
        assertEquals(new DeadlineDue(-3, "overdue"), GoalCalculator.deadlineDue(TODAY.minusDays(3), 0, 0, TODAY));
        assertEquals(new DeadlineDue(-3, "done"), GoalCalculator.deadlineDue(TODAY.minusDays(3), 2, 2, TODAY));
    }

    @Test
    void streakCountsConsecutiveDays() {
        List<LocalDate> days = List.of(day(1), day(2), day(3), day(4), day(10), day(12), day(13), day(14));
        // Today is still open, so the run ending yesterday counts.
        assertEquals(new Streak(3, 4, false), GoalCalculator.streak(days, TODAY));

        List<LocalDate> withToday = List.of(day(12), day(13), day(14), day(15));
        assertEquals(new Streak(4, 4, true), GoalCalculator.streak(withToday, TODAY));

        // A missed day (14 March) breaks the current streak; the best one is kept.
        assertEquals(new Streak(0, 2, false), GoalCalculator.streak(List.of(day(12), day(13)), TODAY));
        assertEquals(new Streak(0, 0, false), GoalCalculator.streak(List.of(), TODAY));
        assertEquals(new Streak(1, 1, false), GoalCalculator.streak(List.of(day(14), day(16)), TODAY));
    }

    private static LocalDate day(int dayOfMarch) {
        return LocalDate.of(2027, 3, dayOfMarch);
    }
}
