package com.personal.pgf.dto.goals;

import java.time.LocalDate;

public record TimeLog(long id, LocalDate loggedOn, double amount) {
}
