package com.personal.pgf.dto.goals;

/** Progress of a whole-year goal against the pace from its start date to 31 December. */
public record YearlyPace(double percent, double pacePercent, double diffHours, double perDayNeeded, String status) {
}
