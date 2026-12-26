package com.personal.pgf.repository.finance;

import com.personal.pgf.repository.Jdbc;
import com.personal.pgf.dto.finance.Expense;
import jakarta.enterprise.context.ApplicationScoped;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;

@ApplicationScoped
public class ExpenseRepository {

    private static final String COLUMNS = "SELECT id, spent_on, amount, category_code, note FROM expense ";

    private final Jdbc jdbc;

    public ExpenseRepository(Jdbc jdbc) {
        this.jdbc = jdbc;
    }

    /** Expenses with {@code from <= spent_on < to}, newest first; {@code categoryCode} null means all. */
    public List<Expense> findInRange(LocalDate from, LocalDate to, String categoryCode) {
        if (categoryCode == null) {
            return jdbc.query(COLUMNS + "WHERE spent_on >= ? AND spent_on < ? ORDER BY spent_on DESC, id DESC",
                    ExpenseRepository::map, from, to);
        }
        return jdbc.query(COLUMNS + "WHERE spent_on >= ? AND spent_on < ? AND category_code = ? ORDER BY spent_on DESC, id DESC",
                ExpenseRepository::map, from, to, categoryCode);
    }

    public long insert(LocalDate spentOn, long amount, String categoryCode, String note) {
        return jdbc.insert("INSERT INTO expense (spent_on, amount, category_code, note) VALUES (?, ?, ?, ?)",
                spentOn, amount, categoryCode, note);
    }

    public boolean delete(long id) {
        return jdbc.update("DELETE FROM expense WHERE id = ?", id) > 0;
    }

    private static Expense map(ResultSet rs) throws SQLException {
        return new Expense(rs.getLong("id"), rs.getObject("spent_on", LocalDate.class), rs.getLong("amount"),
                rs.getString("category_code"), rs.getString("note"));
    }
}
