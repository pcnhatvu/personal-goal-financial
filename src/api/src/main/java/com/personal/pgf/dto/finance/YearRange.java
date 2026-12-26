package com.personal.pgf.dto.finance;

import java.time.LocalDate;

/** The years the UI can navigate: from the earliest year with data up to the current year. */
public record YearRange(int firstYear, int currentYear, LocalDate today) {
}
