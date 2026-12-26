package com.personal.pgf.dto.finance;

public record GoalProgress(long amount, double percent, long remaining, boolean reached) {
}
