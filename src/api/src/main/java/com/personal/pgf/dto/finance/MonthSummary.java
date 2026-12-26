package com.personal.pgf.dto.finance;

import java.util.List;

public record MonthSummary(
        String month,
        boolean isPartial,
        int daysElapsed,
        Income income,
        long spent,
        long leftOver,
        long invested,
        long dailyAverage,
        Comparison comparison,
        List<CategoryTotal> byCategory,
        List<DayTotal> byDay) {
}
