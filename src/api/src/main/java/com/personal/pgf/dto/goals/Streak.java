package com.personal.pgf.dto.goals;

/** Consecutive days logged or explicitly ticked done on a daily goal ({@code loggedToday}: today counts already). */
public record Streak(int current, int best, boolean loggedToday) {
}
