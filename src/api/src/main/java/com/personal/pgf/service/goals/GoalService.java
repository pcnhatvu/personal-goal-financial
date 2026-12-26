package com.personal.pgf.service.goals;

import com.personal.pgf.dto.goals.DeadlineDue;
import com.personal.pgf.dto.goals.Goal;
import com.personal.pgf.dto.goals.GoalCreateInput;
import com.personal.pgf.dto.goals.GoalUpdateInput;
import com.personal.pgf.dto.goals.GoalYearRange;
import com.personal.pgf.dto.goals.Streak;
import com.personal.pgf.dto.goals.TimeLog;
import com.personal.pgf.dto.goals.TimeLogInput;
import com.personal.pgf.dto.goals.Todo;
import com.personal.pgf.dto.goals.TodoCreateInput;
import com.personal.pgf.dto.goals.TodoUpdateInput;
import com.personal.pgf.dto.goals.YearlyPace;
import com.personal.pgf.error.ApiException;
import com.personal.pgf.repository.goals.GoalCheckInRepository;
import com.personal.pgf.repository.goals.GoalRepository;
import com.personal.pgf.repository.goals.GoalRepository.GoalRow;
import com.personal.pgf.repository.goals.GoalTimeLogRepository;
import com.personal.pgf.repository.goals.GoalTimeLogRepository.GoalDay;
import com.personal.pgf.repository.goals.GoalTodoRepository;
import com.personal.pgf.repository.goals.GoalTodoRepository.GoalTodo;
import jakarta.enterprise.context.ApplicationScoped;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

import static java.util.stream.Collectors.groupingBy;
import static java.util.stream.Collectors.mapping;
import static java.util.stream.Collectors.toList;

/** Goals, their todos and time logs: the rules, ownership checks and calculated fields. */
@ApplicationScoped
public class GoalService {

    public static final String YEARLY = "yearly";
    public static final String DEADLINE = "deadline";
    private static final BigDecimal MAX_DAY_HOURS = BigDecimal.valueOf(24);
    private static final BigDecimal FOUR = BigDecimal.valueOf(4);

    private final GoalRepository goals;
    private final GoalTodoRepository todos;
    private final GoalTimeLogRepository logs;
    private final GoalCheckInRepository checkIns;
    private final Clock clock;

    public GoalService(GoalRepository goals, GoalTodoRepository todos, GoalTimeLogRepository logs,
                       GoalCheckInRepository checkIns, Clock clock) {
        this.goals = goals;
        this.todos = todos;
        this.logs = logs;
        this.checkIns = checkIns;
        this.clock = clock;
    }

    /** A daily whole-year goal without an hour target: ticked "done" per day instead of logging time. */
    public static boolean isCheckInGoal(String kind, Integer targetHours) {
        return YEARLY.equals(kind) && targetHours == null;
    }

    public GoalYearRange years() {
        LocalDate today = today();
        int currentYear = today.getYear();
        return new GoalYearRange(Math.min(goals.firstYear(currentYear), currentYear), currentYear + 1, currentYear, today);
    }

    /** Whole-year goals by id, then deadline goals: open ones soonest first, completed ones last. */
    public List<Goal> list(int year, String kind) {
        if (kind != null && !YEARLY.equals(kind) && !DEADLINE.equals(kind)) {
            throw ApiException.badRequest("kind", "must be yearly or deadline");
        }
        LocalDate today = today();
        Map<Long, List<Todo>> todosByGoal = todos.findByYear(year).stream()
                .collect(groupingBy(GoalTodo::goalId, mapping(GoalTodo::todo, toList())));
        Map<Long, List<LocalDate>> daysByGoal = logs.dailyGoalDaysByYear(year).stream()
                .collect(groupingBy(GoalDay::goalId, mapping(GoalDay::day, toList())));
        Map<Long, List<LocalDate>> checkInsByGoal = checkIns.daysByYear(year).stream()
                .collect(groupingBy(GoalDay::goalId, mapping(GoalDay::day, toList())));

        List<Goal> yearly = new ArrayList<>();
        List<Goal> deadline = new ArrayList<>();
        for (GoalRow row : goals.findByYear(year)) {
            if (kind != null && !kind.equals(row.kind())) {
                continue;
            }
            Map<Long, List<LocalDate>> streakDays = isCheckInGoal(row.kind(), row.targetHours()) ? checkInsByGoal : daysByGoal;
            Goal goal = toGoal(row, todosByGoal.getOrDefault(row.id(), List.of()), streakDays.getOrDefault(row.id(), List.of()), today);
            (YEARLY.equals(row.kind()) ? yearly : deadline).add(goal);
        }
        deadline.sort(Comparator.comparing((Goal g) -> "done".equals(g.due().state()))
                .thenComparing(Goal::deadline)
                .thenComparingLong(Goal::id));
        yearly.addAll(deadline);
        return yearly;
    }

    public Goal get(long id) {
        return load(id);
    }

    public Goal create(GoalCreateInput input) {
        LocalDate today = today();
        int lastYear = today.getYear() + 1;
        if (input.year() > lastYear) {
            throw ApiException.badRequest("year", "must not be after " + lastYear);
        }
        // Today for the current year, otherwise 1 January of the chosen year (the UI's newGoalStartDate).
        LocalDate startDate = input.year() == today.getYear() ? today : LocalDate.of(input.year(), 1, 1);
        checkKindFields(input.kind(), startDate, input.year(), input.targetHours(), input.deadline(), input.daily());
        long id = goals.insert(input.kind(), input.title().trim(), startDate, input.daily(), input.targetHours(), input.deadline());
        return load(id);
    }

    public Goal update(long id, GoalUpdateInput input) {
        GoalRow row = find(id);
        checkKindFields(row.kind(), row.startDate(), row.year(), input.targetHours(), input.deadline(), input.daily());
        if (!goals.update(id, input.title().trim(), input.daily(), input.targetHours(), input.deadline())) {
            throw goalNotFound(id);
        }
        return load(id);
    }

    public void delete(long id) {
        if (!goals.delete(id)) {
            throw goalNotFound(id);
        }
    }

    public Todo createTodo(long goalId, TodoCreateInput input) {
        find(goalId);
        String text = input.text().trim();
        return new Todo(todos.insert(goalId, text), text, false);
    }

    public Todo updateTodo(long goalId, long todoId, TodoUpdateInput input) {
        String text = input.text().trim();
        if (!todos.update(goalId, todoId, text, input.done())) {
            throw ApiException.notFound("Todo " + todoId + " of goal " + goalId + " does not exist.");
        }
        return new Todo(todoId, text, input.done());
    }

    public void deleteTodo(long goalId, long todoId) {
        if (!todos.delete(goalId, todoId)) {
            throw ApiException.notFound("Todo " + todoId + " of goal " + goalId + " does not exist.");
        }
    }

    public List<TimeLog> listTimeLogs(long goalId) {
        find(goalId);
        return logs.findByGoal(goalId);
    }

    public TimeLog createTimeLog(long goalId, TimeLogInput input) {
        GoalRow goal = find(goalId);
        LocalDate day = input.loggedOn();
        LocalDate today = today();
        LocalDate yearEnd = LocalDate.of(goal.year(), 12, 31);
        if (day.isBefore(goal.startDate())) {
            throw ApiException.badRequest("loggedOn", "must not be before the goal's start date " + goal.startDate());
        }
        if (day.isAfter(today)) {
            throw ApiException.badRequest("loggedOn", "must not be in the future");
        }
        if (day.isAfter(yearEnd)) {
            throw ApiException.badRequest("loggedOn", "must be in " + goal.year());
        }
        BigDecimal hours = input.hours();
        if (hours.multiply(FOUR).stripTrailingZeros().scale() > 0) {
            throw ApiException.badRequest("hours", "must be in quarter-hour steps");
        }
        if (logs.dayTotal(goalId, day).add(hours).compareTo(MAX_DAY_HOURS) > 0) {
            throw ApiException.badRequest("hours", "would make more than 24 hours on " + day);
        }
        return new TimeLog(logs.insert(goalId, day, hours), day, hours.doubleValue());
    }

    public void deleteTimeLog(long goalId, long logId) {
        if (!logs.delete(goalId, logId)) {
            throw ApiException.notFound("Time log " + logId + " of goal " + goalId + " does not exist.");
        }
    }

    /** Ticks a day of a check-in goal as done. Ticking it twice changes nothing. Returns the goal with its new streak. */
    public Goal checkIn(long goalId, String date) {
        GoalRow goal = findCheckInGoal(goalId);
        checkInDay(goal, date, true);
        return load(goalId);
    }

    /** Unticks a day of a check-in goal. Unticking a day that is not ticked changes nothing. */
    public Goal undoCheckIn(long goalId, String date) {
        GoalRow goal = findCheckInGoal(goalId);
        checkInDay(goal, date, false);
        return load(goalId);
    }

    LocalDate today() {
        return LocalDate.now(clock);
    }

    private GoalRow findCheckInGoal(long goalId) {
        GoalRow goal = find(goalId);
        if (!isCheckInGoal(goal.kind(), goal.targetHours())) {
            throw ApiException.badRequest("id", "is not a check-in goal (a whole-year goal without targetHours); log time instead");
        }
        return goal;
    }

    private void checkInDay(GoalRow goal, String date, boolean done) {
        LocalDate day;
        try {
            day = LocalDate.parse(date);
        } catch (DateTimeParseException e) {
            throw ApiException.badRequest("date", "must be a date like 2027-03-15");
        }
        if (day.isBefore(goal.startDate())) {
            throw ApiException.badRequest("date", "must not be before the goal's start date " + goal.startDate());
        }
        if (day.isAfter(today())) {
            throw ApiException.badRequest("date", "must not be in the future");
        }
        if (day.getYear() != goal.year()) {
            throw ApiException.badRequest("date", "must be in " + goal.year());
        }
        if (done) {
            checkIns.insert(goal.id(), day);
        } else {
            checkIns.delete(goal.id(), day);
        }
    }

    private Goal load(long id) {
        GoalRow row = find(id);
        List<LocalDate> days = !row.daily() ? List.of()
                : isCheckInGoal(row.kind(), row.targetHours()) ? checkIns.daysByGoal(id) : logs.daysByGoal(id);
        return toGoal(row, todos.findByGoal(id), days, today());
    }

    private GoalRow find(long id) {
        return goals.find(id).orElseThrow(() -> goalNotFound(id));
    }

    private static Goal toGoal(GoalRow row, List<Todo> goalTodos, List<LocalDate> days, LocalDate today) {
        int done = (int) goalTodos.stream().filter(Todo::done).count();
        int total = goalTodos.size();
        YearlyPace pace = YEARLY.equals(row.kind()) && row.targetHours() != null
                ? GoalCalculator.yearlyPace(row.startDate(), row.year(), row.targetHours(), row.loggedHours(), today)
                : null;
        DeadlineDue due = DEADLINE.equals(row.kind())
                ? GoalCalculator.deadlineDue(row.deadline(), done, total, today)
                : null;
        Streak streak = row.daily() ? GoalCalculator.streak(days, today) : null;
        return new Goal(row.id(), row.kind(), row.year(), row.title(), row.startDate(), row.daily(), row.targetHours(),
                row.deadline(), row.loggedHours(), goalTodos, done, total, pace, due, streak);
    }

    private static void checkKindFields(String kind, LocalDate startDate, int year, Integer targetHours, LocalDate deadline, boolean daily) {
        if (YEARLY.equals(kind)) {
            if (deadline != null) {
                throw ApiException.badRequest("deadline", "must be empty for a yearly goal");
            }
            // Without an hour target the daily streak is the only thing tracked.
            if (targetHours == null && !daily) {
                throw ApiException.badRequest("daily", "must be true for a yearly goal without targetHours");
            }
            return;
        }
        if (deadline == null) {
            throw ApiException.badRequest("deadline", "is required for a deadline goal");
        }
        if (targetHours != null) {
            throw ApiException.badRequest("targetHours", "must be empty for a deadline goal");
        }
        if (deadline.isBefore(startDate)) {
            throw ApiException.badRequest("deadline", "must not be before the start date " + startDate);
        }
        if (deadline.getYear() != year) {
            throw ApiException.badRequest("deadline", "must be in " + year);
        }
    }

    private static ApiException goalNotFound(long id) {
        return ApiException.notFound("Goal " + id + " does not exist.");
    }
}
