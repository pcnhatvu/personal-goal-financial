package com.personal.pgf.dto.finance;

import java.time.LocalDate;
import java.util.List;

public record DayTotal(LocalDate date, long total, List<CategoryTotal> byCategory) {
}
