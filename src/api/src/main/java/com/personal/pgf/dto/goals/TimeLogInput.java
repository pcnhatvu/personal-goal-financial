package com.personal.pgf.dto.goals;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Time spent on a goal. Quarter-hour steps and the date range are checked by the service. */
public record TimeLogInput(
        @NotNull LocalDate loggedOn,
        @NotNull @DecimalMin("0.25") @DecimalMax("24") BigDecimal hours) {
}
