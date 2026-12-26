package com.personal.pgf.repository.goals;

import com.personal.pgf.repository.Jdbc;
import com.personal.pgf.dto.goals.Todo;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

/** Todos of goals, in the order they were added. Every change is scoped to its goal. */
@ApplicationScoped
public class GoalTodoRepository {

    /** A todo and the goal it belongs to. */
    public record GoalTodo(long goalId, Todo todo) {
    }

    private final Jdbc jdbc;

    public GoalTodoRepository(Jdbc jdbc) {
        this.jdbc = jdbc;
    }

    public List<Todo> findByGoal(long goalId) {
        return jdbc.query("SELECT id, text, is_done FROM goal_todo WHERE goal_id = ? ORDER BY id",
                rs -> new Todo(rs.getLong(1), rs.getString(2), rs.getBoolean(3)), goalId);
    }

    /** Todos of every goal in a year, by goal and then by id. */
    public List<GoalTodo> findByYear(int year) {
        return jdbc.query("SELECT t.goal_id, t.id, t.text, t.is_done FROM goal_todo t JOIN goal g ON g.id = t.goal_id "
                        + "WHERE g.goal_year = ? ORDER BY t.goal_id, t.id",
                rs -> new GoalTodo(rs.getLong(1), new Todo(rs.getLong(2), rs.getString(3), rs.getBoolean(4))), year);
    }

    public long insert(long goalId, String text) {
        return jdbc.insert("INSERT INTO goal_todo (goal_id, text) VALUES (?, ?)", goalId, text);
    }

    public boolean update(long goalId, long id, String text, boolean done) {
        return jdbc.update("UPDATE goal_todo SET text = ?, is_done = ? WHERE id = ? AND goal_id = ?", text, done, id, goalId) > 0;
    }

    public boolean delete(long goalId, long id) {
        return jdbc.update("DELETE FROM goal_todo WHERE id = ? AND goal_id = ?", id, goalId) > 0;
    }
}
