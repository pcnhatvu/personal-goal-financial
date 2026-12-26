package com.personal.pgf.repository.finance;

import com.personal.pgf.repository.Jdbc;
import com.personal.pgf.dto.finance.OtherIncome;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class OtherIncomeRepository {

    private final Jdbc jdbc;

    public OtherIncomeRepository(Jdbc jdbc) {
        this.jdbc = jdbc;
    }

    /** Entries with {@code from <= received_on < to}, oldest first. */
    public List<OtherIncome> findInRange(LocalDate from, LocalDate to) {
        return jdbc.query("SELECT id, received_on, amount, note FROM other_income "
                        + "WHERE received_on >= ? AND received_on < ? ORDER BY received_on, id",
                rs -> new OtherIncome(rs.getLong("id"), rs.getObject("received_on", LocalDate.class),
                        rs.getLong("amount"), rs.getString("note")),
                from, to);
    }

    public long total(LocalDate from, LocalDate to) {
        return jdbc.queryOne("SELECT COALESCE(SUM(amount), 0) FROM other_income WHERE received_on >= ? AND received_on < ?",
                rs -> rs.getLong(1), from, to).orElse(0L);
    }

    /** Total per month (1-12) of the year; months without entries are absent. */
    public Map<Integer, Long> monthlyTotals(int year) {
        Map<Integer, Long> byMonth = new HashMap<>();
        jdbc.query("SELECT MONTH(received_on), SUM(amount) FROM other_income "
                        + "WHERE received_on >= ? AND received_on < ? GROUP BY MONTH(received_on)",
                rs -> byMonth.put(rs.getInt(1), rs.getLong(2)),
                LocalDate.of(year, 1, 1), LocalDate.of(year + 1, 1, 1));
        return byMonth;
    }

    public long insert(LocalDate receivedOn, long amount, String note) {
        return jdbc.insert("INSERT INTO other_income (received_on, amount, note) VALUES (?, ?, ?)", receivedOn, amount, note);
    }

    public boolean update(long id, LocalDate receivedOn, long amount, String note) {
        return jdbc.update("UPDATE other_income SET received_on = ?, amount = ?, note = ? WHERE id = ?",
                receivedOn, amount, note, id) > 0;
    }

    public boolean delete(long id) {
        return jdbc.update("DELETE FROM other_income WHERE id = ?", id) > 0;
    }
}
