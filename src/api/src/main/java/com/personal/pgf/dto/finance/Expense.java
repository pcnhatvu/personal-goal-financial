package com.personal.pgf.dto.finance;

import java.time.LocalDate;

public record Expense(long id, LocalDate spentOn, long amount, String categoryCode, String note) {
}
