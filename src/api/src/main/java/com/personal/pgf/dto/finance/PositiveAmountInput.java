package com.personal.pgf.dto.finance;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record PositiveAmountInput(@NotNull @Min(1) Long amount) {
}
