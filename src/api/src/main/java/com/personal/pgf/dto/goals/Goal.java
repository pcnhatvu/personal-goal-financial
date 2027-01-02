package com.personal.pgf.dto.goals;

import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.List;

/**
 * A goal with its todos and the values calculated from its rows.
 * {@code pace} is set for yearly goals with a target, {@code due} for deadline goals and {@code streak} for daily goals; otherwise null.
 */
public record Goal(
        long id,
        String kind,
        int year,
        String title,
        LocalDate startDate,
        boolean daily,
        boolean checkedInToday,
        boolean timeLoggedToday,
        BigDecimal targetAmount,
        String unit,
        LocalDate deadline,
        double loggedAmount,
        List<Todo> todos,
        int todosDone,
        int todosTotal,
        YearlyPace pace,
        DeadlineDue due,
        Streak streak) {
}
