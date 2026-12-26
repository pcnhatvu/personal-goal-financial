package com.personal.pgf.repository.finance;

import com.personal.pgf.repository.Jdbc;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.LocalDate;
import java.util.List;

/** Spending aggregates for the summaries. Date ranges are half-open so ix_expense_spent_on is used. */
@ApplicationScoped
public class SummaryRepository {

    /** Total spent on one day in one category. */
    public record DayCategoryTotal(LocalDate date, String categoryCode, long total) {
    }

    /** Total spent in one month (1-12) in one category. */
    public record MonthCategoryTotal(int month, String categoryCode, long total) {
    }

    private final Jdbc jdbc;

    public SummaryRepository(Jdbc jdbc) {
        this.jdbc = jdbc;
    }

    public List<DayCategoryTotal> dailyTotals(LocalDate from, LocalDate to) {
        return jdbc.query("SELECT spent_on, category_code, SUM(amount) FROM expense "
                        + "WHERE spent_on >= ? AND spent_on < ? GROUP BY spent_on, category_code",
                rs -> new DayCategoryTotal(rs.getObject(1, LocalDate.class), rs.getString(2), rs.getLong(3)),
                from, to);
    }

    public long totalSpent(LocalDate from, LocalDate to) {
        return jdbc.queryOne("SELECT COALESCE(SUM(amount), 0) FROM expense WHERE spent_on >= ? AND spent_on < ?",
                rs -> rs.getLong(1), from, to).orElse(0L);
    }

    public List<MonthCategoryTotal> monthlyTotals(int year) {
        return jdbc.query("SELECT MONTH(spent_on), category_code, SUM(amount) FROM expense "
                        + "WHERE spent_on >= ? AND spent_on < ? GROUP BY MONTH(spent_on), category_code",
                rs -> new MonthCategoryTotal(rs.getInt(1), rs.getString(2), rs.getLong(3)),
                LocalDate.of(year, 1, 1), LocalDate.of(year + 1, 1, 1));
    }

    /** Earliest year with any income or spending, or {@code fallback} when there is no data. */
    public int firstYear(int fallback) {
        return jdbc.queryOne("SELECT LEAST("
                        + "COALESCE((SELECT MIN(income_year) FROM main_income), ?), "
                        + "COALESCE((SELECT YEAR(MIN(received_on)) FROM other_income), ?), "
                        + "COALESCE((SELECT YEAR(MIN(spent_on)) FROM expense), ?))",
                rs -> rs.getInt(1), fallback, fallback, fallback).orElse(fallback);
    }
}
