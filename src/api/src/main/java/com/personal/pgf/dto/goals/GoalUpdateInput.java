package com.personal.pgf.dto.goals;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/** Edits a goal. Kind, year and start date never change; a yearly goal may have targetHours, a deadline goal needs a deadline. */
public record GoalUpdateInput(
        @NotBlank @Size(max = 100) String title,
        @NotNull Boolean daily,
        @Min(1) @Max(8784) Integer targetHours,
        LocalDate deadline) {
}
