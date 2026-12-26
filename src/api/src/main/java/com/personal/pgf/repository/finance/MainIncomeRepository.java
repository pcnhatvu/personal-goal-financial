package com.personal.pgf.repository.finance;

import com.personal.pgf.repository.Jdbc;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.YearMonth;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@ApplicationScoped
public class MainIncomeRepository {

    private final Jdbc jdbc;

    public MainIncomeRepository(Jdbc jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Long> find(YearMonth month) {
        return jdbc.queryOne("SELECT amount FROM main_income WHERE income_year = ? AND income_month = ?",
                rs -> rs.getLong(1), month.getYear(), month.getMonthValue());
    }

    /** Salary per month (1-12) of the year; months without a salary are absent. */
    public Map<Integer, Long> findByYear(int year) {
        Map<Integer, Long> byMonth = new HashMap<>();
        jdbc.query("SELECT income_month, amount FROM main_income WHERE income_year = ?",
                rs -> byMonth.put(rs.getInt(1), rs.getLong(2)), year);
        return byMonth;
    }

    public void upsert(YearMonth month, long amount) {
        jdbc.update("INSERT INTO main_income (income_year, income_month, amount) VALUES (?, ?, ?) AS new "
                + "ON DUPLICATE KEY UPDATE amount = new.amount", month.getYear(), month.getMonthValue(), amount);
    }
}
