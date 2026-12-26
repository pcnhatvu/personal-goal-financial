package com.personal.pgf.dto.goals;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TodoCreateInput(@NotBlank @Size(max = 120) String text) {
}
