package com.personal.pgf.dto.finance;

import java.time.LocalDate;

public record OtherIncome(long id, LocalDate receivedOn, long amount, String note) {
}
