package com.personal.pgf.dto.goals;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TodoUpdateInput(@NotBlank @Size(max = 120) String text, @NotNull Boolean done) {
}
