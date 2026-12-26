package com.personal.pgf.dto.finance;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** An amount that may be 0 (a month's salary). */
public record AmountInput(@NotNull @Min(0) Long amount) {
}
