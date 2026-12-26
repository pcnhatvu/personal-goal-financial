package com.personal.pgf.dto.finance;

public record Income(long main, long other, long total) {

    public static Income of(long main, long other) {
        return new Income(main, other, main + other);
    }
}
