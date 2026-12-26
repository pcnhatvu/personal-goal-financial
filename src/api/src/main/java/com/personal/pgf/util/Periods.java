package com.personal.pgf.util;

import com.personal.pgf.error.ApiException;

import java.time.YearMonth;
import java.util.regex.Pattern;

/** Parses the month ("YYYY-MM") and year ("YYYY") values used in paths and query strings. */
public final class Periods {

    public static final int MIN_YEAR = 2000;
    public static final int MAX_YEAR = 2999;

    private static final Pattern MONTH = Pattern.compile("\\d{4}-(0[1-9]|1[0-2])");
    private static final Pattern YEAR = Pattern.compile("\\d{4}");

    private Periods() {
    }

    public static YearMonth month(String value) {
        if (value == null || value.isBlank()) {
            throw ApiException.badRequest("month", "is required");
        }
        if (!MONTH.matcher(value).matches()) {
            throw ApiException.badRequest("month", "must be a month in YYYY-MM format");
        }
        YearMonth month = YearMonth.parse(value);
        checkRange("month", month.getYear());
        return month;
    }

    public static int year(String value) {
        if (value == null || !YEAR.matcher(value).matches()) {
            throw ApiException.badRequest("year", "must be a 4-digit year");
        }
        int year = Integer.parseInt(value);
        checkRange("year", year);
        return year;
    }

    private static void checkRange(String field, int year) {
        if (year < MIN_YEAR || year > MAX_YEAR) {
            throw ApiException.badRequest(field, "must be between " + MIN_YEAR + " and " + MAX_YEAR);
        }
    }
}
