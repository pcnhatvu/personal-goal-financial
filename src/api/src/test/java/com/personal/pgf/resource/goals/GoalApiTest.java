package com.personal.pgf.resource.goals;

import com.personal.pgf.dto.goals.Todo;
import com.personal.pgf.repository.goals.GoalCheckInRepository;
import com.personal.pgf.repository.goals.GoalRepository;
import com.personal.pgf.repository.goals.GoalRepository.GoalRow;
import com.personal.pgf.repository.goals.GoalTimeLogRepository;
import com.personal.pgf.repository.goals.GoalTimeLogRepository.GoalMonthAmount;
import com.personal.pgf.repository.goals.GoalTodoRepository;
import com.personal.pgf.repository.goals.GoalTodoRepository.GoalTodo;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Goals HTTP contract with the repositories mocked. The clock is fixed at 2027-03-15. */
@QuarkusTest
class GoalApiTest {

    private static final LocalDate TODAY = LocalDate.of(2027, 3, 15);
    private static final LocalDate JAN_1 = LocalDate.of(2027, 1, 1);

    @InjectMock
    GoalRepository goals;
    @InjectMock
    GoalTodoRepository todos;
    @InjectMock
    GoalTimeLogRepository logs;
    @InjectMock
    GoalCheckInRepository checkIns;

    @Test
    void yearRangeIncludesNextYear() {
        when(goals.firstYear(2027)).thenReturn(2025);

        given().when().get("/api/goals/years").then().statusCode(200)
                .body("firstYear", equalTo(2025), "lastYear", equalTo(2028), "currentYear", equalTo(2027),
                        "today", equalTo("2027-03-15"));
    }

    @Test
    void createYearlyGoalStartsTodayAndReturnsCalculatedFields() {
        when(goals.insert("yearly", "Read books", TODAY, true, new BigDecimal("365"), "books", null)).thenReturn(7L);
        when(goals.find(7L)).thenReturn(Optional.of(new GoalRow(7, "yearly", 2027, "Read books", TODAY, true, new BigDecimal("365"), "books", null, 0)));
        when(logs.daysByGoal(7L)).thenReturn(List.of());

        given().contentType(ContentType.JSON)
                .body("{\"kind\":\"yearly\",\"year\":2027,\"title\":\" Read books \",\"daily\":true,\"targetAmount\":365,\"unit\":\"books\"}")
                .when().post("/api/goals")
                .then().statusCode(201)
                .header("Location", endsWith("/pgf/api/goals/7"))
                .body("id", equalTo(7), "startDate", equalTo("2027-03-15"), "deadline", nullValue(),
                        "unit", equalTo("books"), "targetAmount", equalTo(365),
                        "pace.status", equalTo("on-track"), "due", nullValue(),
                        "streak.current", equalTo(0), "todos.size()", equalTo(0));
    }

    @Test
    void goalForAnotherYearStartsOnFirstJanuary() {
        LocalDate start = LocalDate.of(2028, 1, 1);
        when(goals.insert("deadline", "Move house", start, false, null, "hours", LocalDate.of(2028, 6, 30))).thenReturn(8L);
        when(goals.find(8L)).thenReturn(Optional.of(
                new GoalRow(8, "deadline", 2028, "Move house", start, false, null, "hours", LocalDate.of(2028, 6, 30), 0)));

        given().contentType(ContentType.JSON)
                .body("{\"kind\":\"deadline\",\"year\":2028,\"title\":\"Move house\",\"daily\":false,\"deadline\":\"2028-06-30\"}")
                .when().post("/api/goals")
                .then().statusCode(201)
                .body("startDate", equalTo("2028-01-01"), "pace", nullValue(), "streak", nullValue(),
                        "due.state", equalTo("upcoming"), "due.daysLeft", equalTo(473));
    }

    @Test
    void yearlyGoalWithoutTargetOnlyTracksTheStreak() {
        when(goals.insert("yearly", "Meditate", TODAY, true, null, "hours", null)).thenReturn(9L);
        when(goals.find(9L)).thenReturn(Optional.of(new GoalRow(9, "yearly", 2027, "Meditate", TODAY, true, null, "hours", null, 0)));
        when(logs.daysByGoal(9L)).thenReturn(List.of());

        given().contentType(ContentType.JSON)
                .body("{\"kind\":\"yearly\",\"year\":2027,\"title\":\"Meditate\",\"daily\":true}")
                .when().post("/api/goals")
                .then().statusCode(201)
                .body("targetAmount", nullValue(), "pace", nullValue(), "streak.current", equalTo(0));
    }
    @Test
    void invalidGoalsAreRejected() {
        postGoal("{\"kind\":\"weekly\",\"title\":\" \"}")
                .body("errors.field", hasItems("kind", "year", "title", "daily"));
        postGoal("{\"kind\":\"yearly\",\"year\":2029,\"title\":\"x\",\"daily\":false,\"targetAmount\":5}")
                .body("errors[0].field", equalTo("year"));
        postGoal("{\"kind\":\"yearly\",\"year\":2027,\"title\":\"x\",\"daily\":false}")
                .body("errors[0].field", equalTo("daily"));
        postGoal("{\"kind\":\"yearly\",\"year\":2027,\"title\":\"x\",\"daily\":false,\"targetAmount\":5,\"deadline\":\"2027-05-01\"}")
                .body("errors[0].field", equalTo("deadline"));
        postGoal("{\"kind\":\"deadline\",\"year\":2027,\"title\":\"x\",\"daily\":false,\"deadline\":\"2027-03-14\"}")
                .body("errors[0].message", equalTo("must not be before the start date 2027-03-15"));
        postGoal("{\"kind\":\"deadline\",\"year\":2027,\"title\":\"x\",\"daily\":false,\"deadline\":\"2028-01-01\"}")
                .body("errors[0].message", equalTo("must be in 2027"));
        postGoal("{\"kind\":\"yearly\",\"year\":2027,\"title\":\"x\",\"daily\":false,\"targetAmount\":10000000000}")
                .body("errors[0].field", equalTo("targetAmount"));
        verify(goals, never()).insert(anyString(), anyString(), any(), anyBoolean(), any(), anyString(), any());
    }

    @Test
    void editKeepsTheKindRules() {
        when(goals.find(3L)).thenReturn(Optional.of(new GoalRow(3, "deadline", 2027, "AWS", JAN_1, false, null, "hours", LocalDate.of(2027, 6, 30), 0)));

        given().contentType(ContentType.JSON).body("{\"title\":\"AWS\",\"daily\":false,\"targetAmount\":10}")
                .when().put("/api/goals/3")
                .then().statusCode(400).body("errors[0].field", equalTo("deadline"));
    }

    @Test
    void timeLogRules() {
        when(goals.find(5L)).thenReturn(Optional.of(new GoalRow(5, "yearly", 2027, "Run", LocalDate.of(2027, 2, 1), true, new BigDecimal("100"), "hours", null, 0)));
        when(logs.dayTotal(eq(5L), any())).thenReturn(BigDecimal.ZERO);
        when(logs.dayTotal(5L, LocalDate.of(2027, 3, 10))).thenReturn(new BigDecimal("23.50"));
        when(logs.insert(5L, TODAY, new BigDecimal("1.25"))).thenReturn(120L);

        postLog("{\"loggedOn\":\"2027-03-16\",\"amount\":1}", 400).body("errors[0].message", equalTo("must not be in the future"));
        postLog("{\"loggedOn\":\"2027-01-31\",\"amount\":1}", 400).body("errors[0].field", equalTo("loggedOn"));
        postLog("{\"loggedOn\":\"2027-03-15\",\"amount\":1.3}", 400).body("errors[0].message", equalTo("must be in quarter-hour steps when the unit is hours"));
        postLog("{\"loggedOn\":\"2027-03-15\",\"amount\":0}", 400).body("errors[0].field", equalTo("amount"));
        postLog("{\"loggedOn\":\"2027-03-10\",\"amount\":1}", 400).body("errors[0].message", equalTo("would make more than 24 hours on 2027-03-10"));
        postLog("{\"loggedOn\":\"2027-03-15\",\"amount\":1.25}", 201)
                .header("Location", endsWith("/pgf/api/goals/5/time-logs/120"))
                .body("id", equalTo(120), "loggedOn", equalTo("2027-03-15"), "amount", equalTo(1.25f));
    }

    @Test
    void customUnitLogsAllowFractionalAmountsAboveDailyHoursLimit() {
        when(goals.find(6L)).thenReturn(Optional.of(new GoalRow(6, "yearly", 2027, "Run", JAN_1, true, new BigDecimal("500"), "km", null, 0)));
        when(logs.insert(6L, TODAY, new BigDecimal("42.75"))).thenReturn(121L);

        given().contentType(ContentType.JSON).body("{\"loggedOn\":\"2027-03-15\",\"amount\":42.75}")
                .when().post("/api/goals/6/time-logs")
                .then().statusCode(201).body("amount", equalTo(42.75f));
    }

    @Test
    void unknownGoalsTodosAndLogsAre404() {
        when(goals.find(anyLong())).thenReturn(Optional.empty());
        when(todos.update(anyLong(), anyLong(), anyString(), anyBoolean())).thenReturn(false);
        when(logs.delete(anyLong(), anyLong())).thenReturn(false);

        given().when().get("/api/goals/99").then().statusCode(404);
        given().when().get("/api/goals/99/time-logs").then().statusCode(404);
        given().contentType(ContentType.JSON).body("{\"text\":\"x\"}").when().post("/api/goals/99/todos").then().statusCode(404);
        given().contentType(ContentType.JSON).body("{\"text\":\"x\",\"done\":true}")
                .when().put("/api/goals/1/todos/2").then().statusCode(404);
        given().when().delete("/api/goals/1/time-logs/2").then().statusCode(404);
    }

    @Test
    void checkInsWorkForAllGoalKindsAndJoinDailyStreaks() {
        LocalDate march1 = LocalDate.of(2027, 3, 1);
        when(goals.find(9L)).thenReturn(Optional.of(new GoalRow(9, "yearly", 2027, "Meditate", march1, true, null, "hours", null, 0)));
        when(goals.find(5L)).thenReturn(Optional.of(new GoalRow(5, "yearly", 2027, "Run", march1, true, new BigDecimal("100"), "hours", null, 0)));
        when(goals.find(6L)).thenReturn(Optional.of(new GoalRow(6, "deadline", 2027, "AWS", march1, false, null, "hours", LocalDate.of(2027, 12, 31), 0)));
        when(goals.find(7L)).thenReturn(Optional.of(new GoalRow(7, "yearly", 2027, "Read", march1, true, new BigDecimal("100"), "hours", null, 0)));
        when(checkIns.daysByGoal(9L)).thenReturn(List.of(TODAY.minusDays(1), TODAY));
        when(checkIns.daysByGoal(5L)).thenReturn(List.of(TODAY.minusDays(1), TODAY));
        when(checkIns.daysByGoal(6L)).thenReturn(List.of(TODAY));
        when(checkIns.daysByGoal(7L)).thenReturn(List.of());
        when(logs.daysByGoal(5L)).thenReturn(List.of(TODAY.minusDays(2)));
        when(logs.daysByGoal(7L)).thenReturn(List.of(TODAY));

        given().when().put("/api/goals/9/check-ins/2027-03-15").then().statusCode(200)
                .body("id", equalTo(9), "pace", nullValue(), "checkedInToday", equalTo(true),
                        "streak.current", equalTo(2), "streak.loggedToday", equalTo(true));
        verify(checkIns).insert(9L, TODAY);
        given().when().delete("/api/goals/9/check-ins/2027-03-14").then().statusCode(200);
        verify(checkIns).delete(9L, TODAY.minusDays(1));

        given().when().put("/api/goals/5/check-ins/2027-03-15").then().statusCode(200)
                .body("checkedInToday", equalTo(true), "streak.current", equalTo(3));
        verify(checkIns).insert(5L, TODAY);
        given().when().put("/api/goals/6/check-ins/2027-03-15").then().statusCode(200)
                .body("checkedInToday", equalTo(true), "streak", nullValue());
        verify(checkIns).insert(6L, TODAY);
        given().when().get("/api/goals/7").then().statusCode(200)
                .body("checkedInToday", equalTo(false), "timeLoggedToday", equalTo(true),
                        "streak.loggedToday", equalTo(true));

        given().when().put("/api/goals/9/check-ins/2027-03-16").then().statusCode(400)
                .body("errors[0].message", equalTo("must not be in the future"));
        given().when().put("/api/goals/9/check-ins/2027-02-28").then().statusCode(400).body("errors[0].field", equalTo("date"));
        given().when().put("/api/goals/9/check-ins/2027-02-30").then().statusCode(400).body("errors[0].field", equalTo("date"));
    }

    @Test
    void deleteGoal() {
        when(goals.delete(4L)).thenReturn(true);
        when(goals.delete(99L)).thenReturn(false);

        given().when().delete("/api/goals/4").then().statusCode(204);
        given().when().delete("/api/goals/99").then().statusCode(404)
                .body("detail", equalTo("Goal 99 does not exist."));
        verify(goals).delete(4L);
    }

    @Test
    void badYearOrKindIsA400() {
        given().when().get("/api/goals").then().statusCode(400).body("errors[0].field", equalTo("year"));
        given().when().get("/api/goals?year=2027&kind=weekly").then().statusCode(400).body("errors[0].field", equalTo("kind"));
        given().when().get("/api/goals/summaries/years/27").then().statusCode(400).body("errors[0].field", equalTo("year"));
    }

    @Test
    void listAndSummaryOfAYear() {
        when(goals.findByYear(2027)).thenReturn(List.of(
                new GoalRow(1, "yearly", 2027, "Read", JAN_1, false, new BigDecimal("100"), "books", null, 30),
                new GoalRow(2, "yearly", 2027, "Run", JAN_1, false, new BigDecimal("100"), "km", null, 100),
                new GoalRow(3, "deadline", 2027, "AWS", JAN_1, false, null, "hours", LocalDate.of(2027, 6, 30), 5),
                new GoalRow(4, "deadline", 2027, "Tax", JAN_1, false, null, "hours", LocalDate.of(2027, 3, 31), 0),
                new GoalRow(5, "deadline", 2027, "Visa", JAN_1, false, null, "hours", LocalDate.of(2027, 2, 1), 0)));
        when(logs.goalDaysByYear(2027)).thenReturn(List.of(new GoalTimeLogRepository.GoalDay(3, TODAY)));
        when(todos.findByYear(2027)).thenReturn(List.of(
                new GoalTodo(3, new Todo(11, "Study", true)), new GoalTodo(3, new Todo(12, "Exam", false)),
                new GoalTodo(4, new Todo(13, "File", false)), new GoalTodo(5, new Todo(14, "Apply", true))));
        when(logs.monthlyAmounts(2027)).thenReturn(List.of(
                new GoalMonthAmount(1, 1, 10), new GoalMonthAmount(2, 1, 20), new GoalMonthAmount(1, 3, 5), new GoalMonthAmount(3, 2, 5)));

        given().when().get("/api/goals?year=2027").then().statusCode(200)
                .body("id", contains(1, 2, 4, 3, 5), "[1].pace.status", equalTo("done"), "[4].due.state", equalTo("done"),
                        "[3].todosDone", equalTo(1), "[3].todosTotal", equalTo(2), "[3].timeLoggedToday", equalTo(true));
        given().when().get("/api/goals?year=2027&kind=deadline").then().body("id", contains(4, 3, 5));

        given().when().get("/api/goals/summaries/years/2027").then().statusCode(200)
                .body("isPartial", equalTo(true),
                        "counts.total", equalTo(5), "counts.completed", equalTo(2),
                        "todos.done", equalTo(2), "todos.total", equalTo(4),
                        "nextDeadline.goalId", equalTo(4), "nextDeadline.daysLeft", equalTo(16),
                        "time.goals.goalId", contains(4, 3, 5, 1, 2),
                        "time.goals.unit", contains("hours", "hours", "hours", "books", "km"),
                        "time.months.size()", equalTo(12),
                        "time.months[0].byGoal.goalId", contains(1, 2),
                        "time.months[0].byGoal.amount", contains(10.0f, 20.0f),
                        "time.months[2].isFuture", equalTo(false),
                        "time.months[3].isFuture", equalTo(true),
                        "time.months[1].byGoal.goalId", contains(3));
    }

    private static io.restassured.response.ValidatableResponse postGoal(String body) {
        return given().contentType(ContentType.JSON).body(body).when().post("/api/goals").then().statusCode(400);
    }

    private static io.restassured.response.ValidatableResponse postLog(String body, int status) {
        return given().contentType(ContentType.JSON).body(body).when().post("/api/goals/5/time-logs").then().statusCode(status);
    }
}
