package com.personal.pgf.repository.finance;

import com.personal.pgf.repository.Jdbc;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.Optional;

@ApplicationScoped
public class InvestGoalRepository {

    private final Jdbc jdbc;

    public InvestGoalRepository(Jdbc jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Long> find(int year) {
        return jdbc.queryOne("SELECT amount FROM invest_goal WHERE goal_year = ?", rs -> rs.getLong(1), year);
    }

    public void upsert(int year, long amount) {
        jdbc.update("INSERT INTO invest_goal (goal_year, amount) VALUES (?, ?) AS new "
                + "ON DUPLICATE KEY UPDATE amount = new.amount", year, amount);
    }

    public void delete(int year) {
        jdbc.update("DELETE FROM invest_goal WHERE goal_year = ?", year);
    }
}
