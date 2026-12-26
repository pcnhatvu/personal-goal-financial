package com.personal.pgf.repository.goals;

import com.personal.pgf.repository.Jdbc;
import com.personal.pgf.dto.goals.TimeLog;
import jakarta.enterprise.context.ApplicationScoped;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Time logged on goals. Reads use ix_goal_time_log_goal_day (goal_id, logged_on, hours). */
@ApplicationScoped
public class GoalTimeLogRepository {

    /** A day with time logged on a goal. */
    public record GoalDay(long goalId, LocalDate day) {
    }

    /** Hours logged on a goal in one month (1-12). */
    public record GoalMonthHours(long goalId, int month, double hours) {
    }

    private final Jdbc jdbc;

    public GoalTimeLogRepository(Jdbc jdbc) {
        this.jdbc = jdbc;
    }

    /** Newest first. */
    public List<TimeLog> findByGoal(long goalId) {
        return jdbc.query("SELECT id, logged_on, hours FROM goal_time_log WHERE goal_id = ? ORDER BY logged_on DESC, id DESC",
                rs -> new TimeLog(rs.getLong(1), rs.getObject(2, LocalDate.class), rs.getDouble(3)), goalId);
    }

    /** Distinct days with time logged on one goal, oldest first. */
    public List<LocalDate> daysByGoal(long goalId) {
        return jdbc.query("SELECT DISTINCT logged_on FROM goal_time_log WHERE goal_id = ? ORDER BY logged_on",
                rs -> rs.getObject(1, LocalDate.class), goalId);
    }

    /** Distinct days with time logged on the daily goals of a year, by goal and then oldest first. */
    public List<GoalDay> dailyGoalDaysByYear(int year) {
        return jdbc.query("SELECT DISTINCT l.goal_id, l.logged_on FROM goal g JOIN goal_time_log l ON l.goal_id = g.id "
                        + "WHERE g.goal_year = ? AND g.is_daily ORDER BY l.goal_id, l.logged_on",
                rs -> new GoalDay(rs.getLong(1), rs.getObject(2, LocalDate.class)), year);
    }

    /** Hours per goal and month for the goals of a year; months without time are absent. */
    public List<GoalMonthHours> monthlyHours(int year) {
        return jdbc.query("SELECT l.goal_id, MONTH(l.logged_on), SUM(l.hours) FROM goal g JOIN goal_time_log l ON l.goal_id = g.id "
                        + "WHERE g.goal_year = ? GROUP BY l.goal_id, MONTH(l.logged_on)",
                rs -> new GoalMonthHours(rs.getLong(1), rs.getInt(2), rs.getDouble(3)), year);
    }

    /** Hours already logged on a goal on one day. */
    public BigDecimal dayTotal(long goalId, LocalDate day) {
        return jdbc.queryOne("SELECT COALESCE(SUM(hours), 0) FROM goal_time_log WHERE goal_id = ? AND logged_on = ?",
                rs -> rs.getBigDecimal(1), goalId, day).orElse(BigDecimal.ZERO);
    }

    public long insert(long goalId, LocalDate loggedOn, BigDecimal hours) {
        return jdbc.insert("INSERT INTO goal_time_log (goal_id, logged_on, hours) VALUES (?, ?, ?)", goalId, loggedOn, hours);
    }

    public boolean delete(long goalId, long id) {
        return jdbc.update("DELETE FROM goal_time_log WHERE id = ? AND goal_id = ?", id, goalId) > 0;
    }
}
