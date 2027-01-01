package com.personal.pgf.repository.goals;

import com.personal.pgf.repository.Jdbc;
import jakarta.enterprise.context.ApplicationScoped;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** The goal table, with the amounts logged on each goal. */
@ApplicationScoped
public class GoalRepository {

    /** A goal row plus its target and the sum of its logs. {@code targetAmount} or {@code deadline} is null, by kind. */
    public record GoalRow(long id, String kind, int year, String title, LocalDate startDate, boolean daily,
                          BigDecimal targetAmount, String unit, LocalDate deadline, double loggedAmount) {
    }

    private static final String SELECT = "SELECT g.id, g.kind, g.goal_year, g.title, g.start_date, g.is_daily, "
            + "g.target_amount, g.target_unit, g.deadline, "
            + "COALESCE((SELECT SUM(l.amount) FROM goal_time_log l WHERE l.goal_id = g.id), 0) AS logged_amount "
            + "FROM goal g ";

    private final Jdbc jdbc;

    public GoalRepository(Jdbc jdbc) {
        this.jdbc = jdbc;
    }

    /** Goals of a year, by id. */
    public List<GoalRow> findByYear(int year) {
        return jdbc.query(SELECT + "WHERE g.goal_year = ? ORDER BY g.id", GoalRepository::map, year);
    }

    public Optional<GoalRow> find(long id) {
        return jdbc.queryOne(SELECT + "WHERE g.id = ?", GoalRepository::map, id);
    }

    /** Earliest year with a goal, or {@code fallback} when there is none. */
    public int firstYear(int fallback) {
        return jdbc.queryOne("SELECT COALESCE(MIN(goal_year), ?) FROM goal", rs -> rs.getInt(1), fallback).orElse(fallback);
    }

    public long insert(String kind, String title, LocalDate startDate, boolean daily, BigDecimal targetAmount, String unit, LocalDate deadline) {
        return jdbc.insert("INSERT INTO goal (kind, title, start_date, is_daily, target_amount, target_unit, deadline) VALUES (?, ?, ?, ?, ?, ?, ?)",
                kind, title, startDate, daily, targetAmount, unit, deadline);
    }

    public boolean update(long id, String title, boolean daily, BigDecimal targetAmount, String unit, LocalDate deadline) {
        return jdbc.update("UPDATE goal SET title = ?, is_daily = ?, target_amount = ?, target_unit = ?, deadline = ? WHERE id = ?",
                title, daily, targetAmount, unit, deadline, id) > 0;
    }

    /** Also removes the goal's todos and time logs (ON DELETE CASCADE). */
    public boolean delete(long id) {
        return jdbc.update("DELETE FROM goal WHERE id = ?", id) > 0;
    }

    static GoalRow map(ResultSet rs) throws SQLException {
        return new GoalRow(rs.getLong("id"), rs.getString("kind"), rs.getInt("goal_year"), rs.getString("title"),
                rs.getObject("start_date", LocalDate.class), rs.getBoolean("is_daily"),
                rs.getBigDecimal("target_amount"), rs.getString("target_unit"), rs.getObject("deadline", LocalDate.class),
                rs.getDouble("logged_amount"));
    }
}
