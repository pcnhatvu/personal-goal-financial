package com.personal.pgf.dto.finance;

import java.util.List;

public record YearSummary(
        int year,
        boolean isPartial,
        Income income,
        long spent,
        long leftOver,
        long invested,
        GoalProgress investGoal,
        List<MonthRow> months) {
}
