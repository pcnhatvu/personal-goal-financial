package com.personal.pgf.dto.finance;

import java.util.List;

/** One month column of the year table. */
public record MonthRow(String month, boolean isFuture, Income income, long spent, long leftOver, List<CategoryTotal> byCategory) {
}
