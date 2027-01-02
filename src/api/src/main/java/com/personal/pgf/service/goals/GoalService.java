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
import java.util.stream.Stream;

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
    private static final String HOURS = "hours";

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
        Map<Long, List<LocalDate>> daysByGoal = logs.goalDaysByYear(year).stream()
                .collect(groupingBy(GoalDay::goalId, mapping(GoalDay::day, toList())));
        Map<Long, List<LocalDate>> checkInsByGoal = checkIns.daysByYear(year).stream()
                .collect(groupingBy(GoalDay::goalId, mapping(GoalDay::day, toList())));

        List<Goal> yearly = new ArrayList<>();
        List<Goal> deadline = new ArrayList<>();
        for (GoalRow row : goals.findByYear(year)) {
            if (kind != null && !kind.equals(row.kind())) {
                continue;
            }
            List<LocalDate> checkInDays = checkInsByGoal.getOrDefault(row.id(), List.of());
            List<LocalDate> streakDays = row.daily()
                    ? combineDays(daysByGoal.getOrDefault(row.id(), List.of()), checkInDays)
                    : List.of();
            Goal goal = toGoal(row, todosByGoal.getOrDefault(row.id(), List.of()), streakDays,
                    checkInDays.contains(today), daysByGoal.getOrDefault(row.id(), List.of()).contains(today), today);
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
        String unit = normalizeUnit(input.unit(), HOURS);
        checkKindFields(input.kind(), startDate, input.year(), input.targetAmount(), unit, input.deadline(), input.daily());
        long id = goals.insert(input.kind(), input.title().trim(), startDate, input.daily(), input.targetAmount(), unit, input.deadline());
        return load(id);
    }

    public Goal update(long id, GoalUpdateInput input) {
        GoalRow row = find(id);
        String unit = normalizeUnit(input.unit(), row.unit());
        checkKindFields(row.kind(), row.startDate(), row.year(), input.targetAmount(), unit, input.deadline(), input.daily());
        if (!goals.update(id, input.title().trim(), input.daily(), input.targetAmount(), unit, input.deadline())) {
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
        BigDecimal amount = input.amount();
        if (amount.stripTrailingZeros().scale() > 2) {
            throw ApiException.badRequest("amount", "must have no more than 2 decimal places");
        }
        if (HOURS.equals(goal.unit())) {
            if (amount.multiply(FOUR).stripTrailingZeros().scale() > 0) {
                throw ApiException.badRequest("amount", "must be in quarter-hour steps when the unit is hours");
            }
            if (logs.dayTotal(goalId, day).add(amount).compareTo(MAX_DAY_HOURS) > 0) {
                throw ApiException.badRequest("amount", "would make more than 24 hours on " + day);
            }
        }
        return new TimeLog(logs.insert(goalId, day, amount), day, amount.doubleValue());
    }

    public void deleteTimeLog(long goalId, long logId) {
        if (!logs.delete(goalId, logId)) {
            throw ApiException.notFound("Time log " + logId + " of goal " + goalId + " does not exist.");
        }
    }

    /** Ticks a goal as done on one day. Ticking it twice changes nothing. */
    public Goal checkIn(long goalId, String date) {
        GoalRow goal = find(goalId);
        checkInDay(goal, date, true);
        return load(goalId);
    }

    /** Unticks a goal for one day. Unticking a day that is not ticked changes nothing. */
    public Goal undoCheckIn(long goalId, String date) {
        GoalRow goal = find(goalId);
        checkInDay(goal, date, false);
        return load(goalId);
    }

    LocalDate today() {
        return LocalDate.now(clock);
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
        List<LocalDate> checkInDays = checkIns.daysByGoal(id);
        List<LocalDate> loggedDays = logs.daysByGoal(id);
        List<LocalDate> days = row.daily() ? combineDays(loggedDays, checkInDays) : List.of();
        LocalDate today = today();
        return toGoal(row, todos.findByGoal(id), days, checkInDays.contains(today), loggedDays.contains(today), today);
    }

    private GoalRow find(long id) {
        return goals.find(id).orElseThrow(() -> goalNotFound(id));
    }

    private static Goal toGoal(GoalRow row, List<Todo> goalTodos, List<LocalDate> days,
                               boolean checkedInToday, boolean timeLoggedToday, LocalDate today) {
        int done = (int) goalTodos.stream().filter(Todo::done).count();
        int total = goalTodos.size();
        YearlyPace pace = YEARLY.equals(row.kind()) && row.targetAmount() != null
                ? GoalCalculator.yearlyPace(row.startDate(), row.year(), row.targetAmount().doubleValue(), row.loggedAmount(), today)
                : null;
        DeadlineDue due = DEADLINE.equals(row.kind())
                ? GoalCalculator.deadlineDue(row.deadline(), done, total, today)
                : null;
        Streak streak = row.daily() ? GoalCalculator.streak(days, today) : null;
        return new Goal(row.id(), row.kind(), row.year(), row.title(), row.startDate(), row.daily(), checkedInToday, timeLoggedToday, row.targetAmount(),
                row.unit(), row.deadline(), row.loggedAmount(), goalTodos, done, total, pace, due, streak);
    }

    private static List<LocalDate> combineDays(List<LocalDate> loggedDays, List<LocalDate> checkInDays) {
        return Stream.concat(loggedDays.stream(), checkInDays.stream()).distinct().sorted().toList();
    }

    private static void checkKindFields(String kind, LocalDate startDate, int year, BigDecimal targetAmount, String unit, LocalDate deadline, boolean daily) {
        if (YEARLY.equals(kind)) {
            if (deadline != null) {
                throw ApiException.badRequest("deadline", "must be empty for a yearly goal");
            }
            if (targetAmount != null && targetAmount.stripTrailingZeros().scale() > 2) {
                throw ApiException.badRequest("targetAmount", "must have no more than 2 decimal places");
            }
            if (targetAmount == null && !daily) {
                throw ApiException.badRequest("daily", "must be true for a yearly goal without a target");
            }
            return;
        }
        if (deadline == null) {
            throw ApiException.badRequest("deadline", "is required for a deadline goal");
        }
        if (targetAmount != null) {
            throw ApiException.badRequest("targetAmount", "must be empty for a deadline goal");
        }
        if (!HOURS.equals(unit)) throw ApiException.badRequest("unit", "must be hours for a deadline goal");
        if (deadline.isBefore(startDate)) {
            throw ApiException.badRequest("deadline", "must not be before the start date " + startDate);
        }
        if (deadline.getYear() != year) {
            throw ApiException.badRequest("deadline", "must be in " + year);
        }
    }

    private static String normalizeUnit(String unit, String fallback) {
        String normalized = unit == null ? fallback : unit.trim();
        if (normalized == null || normalized.isEmpty()) {
            throw ApiException.badRequest("unit", "must not be empty");
        }
        return normalized;
    }

    private static ApiException goalNotFound(long id) {
        return ApiException.notFound("Goal " + id + " does not exist.");
    }
}
