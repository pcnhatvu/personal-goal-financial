package com.personal.pgf.dto.goals;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

/** An amount tracked toward a goal. Its upper limit and date range are checked by the service. */
public record TimeLogInput(
        @NotNull LocalDate loggedOn,
        @NotNull @DecimalMin("0.01") @DecimalMax("999999.99") BigDecimal amount) {
}
