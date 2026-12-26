package com.personal.pgf.dto.finance;

/**
 * Spending compared with the previous month. For the current month only its first {@code days} days count.
 * {@code changePercent} is null when the previous month had no spending.
 */
public record Comparison(String previousMonth, int days, long previousSpent, Double changePercent) {
}
