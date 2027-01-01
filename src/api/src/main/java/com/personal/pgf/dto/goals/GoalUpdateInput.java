package com.personal.pgf.dto.goals;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Edits a goal. Kind, year and start date never change; a yearly goal may have a unit target, a deadline goal needs a deadline. */
public record GoalUpdateInput(
        @NotBlank @Size(max = 100) String title,
        @NotNull Boolean daily,
        @DecimalMin("0.01") @DecimalMax("9999999999.99") BigDecimal targetAmount,
        @Size(max = 24) String unit,
        LocalDate deadline) {
}
