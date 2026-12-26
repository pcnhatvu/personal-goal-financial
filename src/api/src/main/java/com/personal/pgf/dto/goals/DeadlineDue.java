package com.personal.pgf.dto.goals;

/** Days left until a deadline goal's date and its state: done, upcoming, due-today or overdue. */
public record DeadlineDue(long daysLeft, String state) {
}
