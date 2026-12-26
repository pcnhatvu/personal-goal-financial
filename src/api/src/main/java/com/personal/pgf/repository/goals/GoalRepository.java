package com.personal.pgf.repository.goals;

import com.personal.pgf.repository.Jdbc;
import jakarta.enterprise.context.ApplicationScoped;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** The goal table, with the hours logged on each goal. */
@ApplicationScoped
public class GoalRepository {

    /** A goal row plus the sum of its time log. {@code targetHours} or {@code deadline} is null, by kind. */
    public record GoalRow(long id, String kind, int year, String title, LocalDate startDate, boolean daily,
                          Integer targetHours, LocalDate deadline, double loggedHours) {
    }

    private static final String SELECT = "SELECT g.id, g.kind, g.goal_year, g.title, g.start_date, g.is_daily, "
            + "g.target_hours, g.deadline, "
            + "COALESCE((SELECT SUM(l.hours) FROM goal_time_log l WHERE l.goal_id = g.id), 0) AS logged_hours "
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

    public long insert(String kind, String title, LocalDate startDate, boolean daily, Integer targetHours, LocalDate deadline) {
        return jdbc.insert("INSERT INTO goal (kind, title, start_date, is_daily, target_hours, deadline) VALUES (?, ?, ?, ?, ?, ?)",
                kind, title, startDate, daily, targetHours, deadline);
    }

    public boolean update(long id, String title, boolean daily, Integer targetHours, LocalDate deadline) {
        return jdbc.update("UPDATE goal SET title = ?, is_daily = ?, target_hours = ?, deadline = ? WHERE id = ?",
                title, daily, targetHours, deadline, id) > 0;
    }

    /** Also removes the goal's todos and time logs (ON DELETE CASCADE). */
    public boolean delete(long id) {
        return jdbc.update("DELETE FROM goal WHERE id = ?", id) > 0;
    }

    private static GoalRow map(ResultSet rs) throws SQLException {
        int targetHours = rs.getInt("target_hours");
        return new GoalRow(rs.getLong("id"), rs.getString("kind"), rs.getInt("goal_year"), rs.getString("title"),
                rs.getObject("start_date", LocalDate.class), rs.getBoolean("is_daily"),
                rs.wasNull() ? null : targetHours, rs.getObject("deadline", LocalDate.class),
                rs.getDouble("logged_hours"));
    }
}
