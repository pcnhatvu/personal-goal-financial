package com.personal.pgf.dto.goals;

/** Consecutive days with time logged on a daily goal, or ticked done on a check-in goal ({@code loggedToday}: today counts already). */
public record Streak(int current, int best, boolean loggedToday) {
}
