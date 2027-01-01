package com.personal.pgf.resource;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.QuarkusTestProfile;
import io.quarkus.test.junit.TestProfile;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.Map;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Full REST flow against a real MySQL database (empty schema, migrated by Flyway).
 * Runs only with DB_IT=true; see README "Integration tests". The clock is fixed at 2027-03-15.
 */
@QuarkusTest
@TestProfile(DatabaseIntegrationTest.RealDatabase.class)
@EnabledIfEnvironmentVariable(named = "DB_IT", matches = "true")
class DatabaseIntegrationTest {

    public static class RealDatabase implements QuarkusTestProfile {
        @Override
        public Map<String, String> getConfigOverrides() {
            return Map.of(
                    "quarkus.flyway.migrate-at-start", "true",
                    "quarkus.datasource.jdbc.url", env("DB_IT_URL", "jdbc:mysql://localhost:3306/personal_goal_financial_test"),
                    "quarkus.datasource.username", env("DB_IT_USERNAME", "root"),
                    "quarkus.datasource.password", env("DB_IT_PASSWORD", ""));
        }

        private static String env(String name, String fallback) {
            String value = System.getenv(name);
            return value == null ? fallback : value;
        }
    }

    @Inject
    DataSource dataSource;

    @BeforeEach
    void clean() throws Exception {
        try (Connection c = dataSource.getConnection(); Statement s = c.createStatement()) {
            for (String table : new String[]{"expense", "other_income", "main_income", "invest_goal", "goal"}) {
                s.executeUpdate("DELETE FROM " + table);
            }
        }
    }

    @Test
    void fullFlow() throws Exception {
        given().when().get("/api/categories").then().statusCode(200).body("$", hasSize(6), "[2].code", equalTo("invest"));

        post("/api/expenses", "{\"spentOn\":\"2026-12-31\",\"amount\":10000,\"categoryCode\":\"eat\"}");
        post("/api/expenses", "{\"spentOn\":\"2027-02-10\",\"amount\":50000,\"categoryCode\":\"eat\"}");
        post("/api/expenses", "{\"spentOn\":\"2027-02-20\",\"amount\":70000,\"categoryCode\":\"move\"}");
        post("/api/expenses", "{\"spentOn\":\"2027-03-01\",\"amount\":100000,\"categoryCode\":\"eat\",\"note\":\"Phở\"}");
        int investId = post("/api/expenses", "{\"spentOn\":\"2027-03-15\",\"amount\":3000000,\"categoryCode\":\"invest\"}");

        given().contentType(ContentType.JSON).body("{\"amount\":30000000}")
                .when().put("/api/main-income/2027-03").then().statusCode(200).body("amount", equalTo(30000000));
        given().contentType(ContentType.JSON).body("{\"amount\":31000000}")
                .when().put("/api/main-income/2027-03").then().statusCode(200);
        given().when().get("/api/main-income/2027-04").then().statusCode(200).body("amount", equalTo(0));

        int otherId = post("/api/other-incomes", "{\"receivedOn\":\"2027-03-05\",\"amount\":2000000,\"note\":\"Freelance\"}");
        given().contentType(ContentType.JSON).body("{\"receivedOn\":\"2027-03-05\",\"amount\":2000000,\"note\":\"Freelance\"}")
                .when().put("/api/other-incomes/" + otherId).then().statusCode(200);
        int removedId = post("/api/other-incomes", "{\"receivedOn\":\"2027-03-06\",\"amount\":5,\"note\":\"typo\"}");
        given().when().delete("/api/other-incomes/" + removedId).then().statusCode(204);
        given().when().get("/api/other-incomes?month=2027-03").then().statusCode(200).body("$", hasSize(1));

        given().contentType(ContentType.JSON).body("{\"amount\":400000000}")
                .when().put("/api/invest-goals/2027").then().statusCode(200);

        given().when().get("/api/expenses?month=2027-03").then().statusCode(200)
                .body("$", hasSize(2), "[0].id", equalTo(investId), "[1].note", equalTo("Phở"));
        given().when().get("/api/expenses?month=2027-03&category=eat").then().body("$", hasSize(1));

        given().when().get("/api/summaries/months/2027-03").then().statusCode(200)
                .body("isPartial", equalTo(true),
                        "daysElapsed", equalTo(15),
                        "spent", equalTo(3100000),
                        "invested", equalTo(3000000),
                        "income.total", equalTo(33000000),
                        "leftOver", equalTo(29900000),
                        "comparison.days", equalTo(15),
                        "comparison.previousSpent", equalTo(50000),
                        "comparison.changePercent", equalTo(6100.0f),
                        "byDay", hasSize(15),
                        "byDay[14].total", equalTo(3000000));

        given().when().get("/api/summaries/years/2027").then().statusCode(200)
                .body("spent", equalTo(3220000),
                        "investGoal.percent", equalTo(0.8f),
                        "investGoal.remaining", equalTo(397000000),
                        "months[2].isFuture", equalTo(false),
                        "months[3].isFuture", equalTo(true));

        given().when().get("/api/years").then().body("firstYear", equalTo(2026), "currentYear", equalTo(2027));

        try (Connection c = dataSource.getConnection(); Statement s = c.createStatement();
             ResultSet rs = s.executeQuery("SELECT spent, left_over FROM v_monthly_summary WHERE summary_year = 2027 AND summary_month = 3")) {
            assertTrue(rs.next());
            assertEquals(3_100_000, rs.getLong(1));
            assertEquals(29_900_000, rs.getLong(2));
        }

        given().when().delete("/api/expenses/" + investId).then().statusCode(204);
        given().when().delete("/api/expenses/" + investId).then().statusCode(404);
        given().when().delete("/api/invest-goals/2027").then().statusCode(204);
        given().when().get("/api/invest-goals/2027").then().statusCode(404);
    }

    @Test
    void goalsFlow() {
        int readId = post("/api/goals", "{\"kind\":\"yearly\",\"year\":2027,\"title\":\"Read\",\"daily\":true,\"targetAmount\":100,\"unit\":\"books\"}");
        int awsId = post("/api/goals", "{\"kind\":\"deadline\",\"year\":2027,\"title\":\"AWS\",\"daily\":false,\"deadline\":\"2027-06-30\"}");
        post("/api/goals", "{\"kind\":\"yearly\",\"year\":2028,\"title\":\"Plan\",\"daily\":false,\"targetAmount\":10,\"unit\":\"km\"}");

        post("/api/goals/" + readId + "/time-logs", "{\"loggedOn\":\"2027-03-15\",\"amount\":1.5}");
        post("/api/goals/" + readId + "/time-logs", "{\"loggedOn\":\"2027-03-15\",\"amount\":0.25}");
        int removedLog = post("/api/goals/" + readId + "/time-logs", "{\"loggedOn\":\"2027-03-15\",\"amount\":2}");
        given().when().delete("/api/goals/" + readId + "/time-logs/" + removedLog).then().statusCode(204);
        given().when().delete("/api/goals/" + awsId + "/time-logs/" + removedLog).then().statusCode(404);
        post("/api/goals/" + awsId + "/time-logs", "{\"loggedOn\":\"2027-03-15\",\"amount\":3}");

        int todoId = post("/api/goals/" + awsId + "/todos", "{\"text\":\"Study\"}");
        given().contentType(ContentType.JSON).body("{\"text\":\"Study\",\"done\":true}")
                .when().put("/api/goals/" + awsId + "/todos/" + todoId).then().statusCode(200).body("done", equalTo(true));

        given().when().get("/api/goals/" + readId).then().statusCode(200)
                .body("startDate", equalTo("2027-03-15"), "loggedAmount", equalTo(1.75f), "unit", equalTo("books"),
                        "streak.current", equalTo(1), "streak.loggedToday", equalTo(true));
        given().when().get("/api/goals/" + readId + "/time-logs").then().body("$", hasSize(2));
        given().when().get("/api/goals?year=2027").then().statusCode(200)
                .body("$", hasSize(2), "[1].due.state", equalTo("done"));

        given().contentType(ContentType.JSON).body("{\"title\":\"Read more\",\"daily\":false,\"targetAmount\":120,\"unit\":\"books\"}")
                .when().put("/api/goals/" + readId).then().statusCode(200)
                .body("title", equalTo("Read more"), "streak", nullValue());

        given().when().get("/api/goals/summaries/years/2027").then().statusCode(200)
                .body("counts.total", equalTo(2), "counts.completed", equalTo(1),
                        "time.months[2].byGoal.goalId", contains(awsId, readId),
                        "time.months[2].byGoal.amount", contains(3.0f, 1.75f));
        given().when().get("/api/goals/years").then().body("firstYear", equalTo(2027), "lastYear", equalTo(2028));

        int meditateId = post("/api/goals", "{\"kind\":\"yearly\",\"year\":2027,\"title\":\"Meditate\",\"daily\":true}");
        for (int i = 0; i < 2; i++) {
            given().when().put("/api/goals/" + meditateId + "/check-ins/2027-03-15").then().statusCode(200)
                    .body("streak.current", equalTo(1), "streak.loggedToday", equalTo(true));
        }
        given().when().delete("/api/goals/" + meditateId + "/check-ins/2027-03-15").then().statusCode(200)
                .body("streak.current", equalTo(0));
        given().when().put("/api/goals/" + readId + "/check-ins/2027-03-15").then().statusCode(400);

        given().when().delete("/api/goals/" + awsId).then().statusCode(204);
        given().when().get("/api/goals/" + awsId + "/time-logs").then().statusCode(404);
    }

    private static int post(String path, String body) {
        return given().contentType(ContentType.JSON).body(body)
                .when().post(path)
                .then().statusCode(201)
                .extract().path("id");
    }
}
