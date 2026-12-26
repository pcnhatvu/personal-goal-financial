package com.personal.pgf.dto.goals;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/**
 * A new goal. A yearly goal may have {@code targetHours} (optional, e.g. a streak-only goal),
 * a deadline goal needs {@code deadline}; checked by the service.
 */
public record GoalCreateInput(
        @NotNull @Pattern(regexp = "yearly|deadline", message = "must be yearly or deadline") String kind,
        @NotNull @Min(2000) @Max(2999) Integer year,
        @NotBlank @Size(max = 100) String title,
        @NotNull Boolean daily,
        @Min(1) @Max(8784) Integer targetHours,
        LocalDate deadline) {
}
