package com.personal.pgf.dto.finance;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ExpenseInput(
        @NotNull LocalDate spentOn,
        @NotNull @Min(1) Long amount,
        @NotBlank String categoryCode,
        @Size(max = 255) String note) {
}
