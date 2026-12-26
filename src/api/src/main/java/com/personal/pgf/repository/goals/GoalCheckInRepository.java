package com.personal.pgf.repository.goals;

import com.personal.pgf.repository.Jdbc;
import com.personal.pgf.repository.goals.GoalTimeLogRepository.GoalDay;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.LocalDate;
import java.util.List;

/** "Done today" ticks of check-in goals (daily whole-year goals without an hour target). */
@ApplicationScoped
public class GoalCheckInRepository {

    private final Jdbc jdbc;

    public GoalCheckInRepository(Jdbc jdbc) {
        this.jdbc = jdbc;
    }

    /** Days ticked on one goal, oldest first. */
    public List<LocalDate> daysByGoal(long goalId) {
        return jdbc.query("SELECT done_on FROM goal_check_in WHERE goal_id = ? ORDER BY done_on",
                rs -> rs.getObject(1, LocalDate.class), goalId);
    }

    /** Days ticked on the goals of a year, by goal and then oldest first. */
    public List<GoalDay> daysByYear(int year) {
        return jdbc.query("SELECT c.goal_id, c.done_on FROM goal g JOIN goal_check_in c ON c.goal_id = g.id "
                        + "WHERE g.goal_year = ? ORDER BY c.goal_id, c.done_on",
                rs -> new GoalDay(rs.getLong(1), rs.getObject(2, LocalDate.class)), year);
    }

    /** Ticks a day; ticking it again changes nothing. */
    public void insert(long goalId, LocalDate day) {
        jdbc.update("INSERT IGNORE INTO goal_check_in (goal_id, done_on) VALUES (?, ?)", goalId, day);
    }

    public void delete(long goalId, LocalDate day) {
        jdbc.update("DELETE FROM goal_check_in WHERE goal_id = ? AND done_on = ?", goalId, day);
    }
}