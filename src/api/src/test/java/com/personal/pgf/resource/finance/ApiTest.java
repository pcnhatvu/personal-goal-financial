package com.personal.pgf.resource.finance;

import com.personal.pgf.error.DataAccessException;
import com.personal.pgf.repository.finance.CategoryRepository;
import com.personal.pgf.repository.finance.ExpenseRepository;
import com.personal.pgf.repository.finance.InvestGoalRepository;
import com.personal.pgf.repository.finance.OtherIncomeRepository;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.sql.SQLException;
import java.time.LocalDate;
import java.util.Optional;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

/** HTTP contract tests with the repositories mocked, so no database is needed. */
@QuarkusTest
class ApiTest {

    @InjectMock
    CategoryRepository categories;
    @InjectMock
    ExpenseRepository expenses;
    @InjectMock
    OtherIncomeRepository otherIncome;
    @InjectMock
    InvestGoalRepository goals;

    @BeforeEach
    void setUp() {
        when(categories.exists(anyString())).thenReturn(false);
        when(categories.exists("eat")).thenReturn(true);
    }

    @Test
    void createExpenseReturns201WithLocation() {
        when(expenses.insert(LocalDate.of(2027, 3, 15), 45_000, "eat", "Phở")).thenReturn(42L);

        given().contentType(ContentType.JSON)
                .body("{\"spentOn\":\"2027-03-15\",\"amount\":45000,\"categoryCode\":\"eat\",\"note\":\" Phở \"}")
                .when().post("/api/expenses")
                .then().statusCode(201)
                .header("Location", endsWith("/pgf/api/expenses/42"))
                .body("id", equalTo(42), "note", equalTo("Phở"), "spentOn", equalTo("2027-03-15"));
    }

    @Test
    void invalidExpenseListsEveryField() {
        given().contentType(ContentType.JSON)
                .body("{\"amount\":0,\"categoryCode\":\"\"}")
                .when().post("/api/expenses")
                .then().statusCode(400)
                .contentType(startsWith("application/problem+json"))
                .body("status", equalTo(400),
                        "errors.field", hasItems("amount", "categoryCode", "spentOn"));
    }

    @Test
    void futureDateAndUnknownCategoryAreRejected() {
        given().contentType(ContentType.JSON)
                .body("{\"spentOn\":\"2027-03-16\",\"amount\":1,\"categoryCode\":\"eat\"}")
                .when().post("/api/expenses")
                .then().statusCode(400).body("errors[0].field", equalTo("spentOn"));

        given().contentType(ContentType.JSON)
                .body("{\"spentOn\":\"2027-03-15\",\"amount\":1,\"categoryCode\":\"food\"}")
                .when().post("/api/expenses")
                .then().statusCode(400).body("errors[0].field", equalTo("categoryCode"));
    }

    @Test
    void badDateFormatIsA400OnThatField() {
        given().contentType(ContentType.JSON)
                .body("{\"spentOn\":\"15/03/2027\",\"amount\":1,\"categoryCode\":\"eat\"}")
                .when().post("/api/expenses")
                .then().statusCode(400).body("errors[0].field", equalTo("spentOn"));
    }

    @Test
    void malformedJsonIsA400Problem() {
        given().contentType(ContentType.JSON).body("{\"amount\":")
                .when().post("/api/expenses")
                .then().statusCode(400)
                .contentType(startsWith("application/problem+json"))
                .body("detail", equalTo("The request body is not valid JSON."));
    }

    @Test
    void badOrMissingMonthIsA400() {
        given().when().get("/api/expenses?month=2027-13")
                .then().statusCode(400).body("errors[0].field", equalTo("month"));
        given().when().get("/api/other-incomes")
                .then().statusCode(400).body("errors[0].message", equalTo("is required"));
        given().when().get("/api/summaries/years/27")
                .then().statusCode(400).body("errors[0].field", equalTo("year"));
    }

    @Test
    void unknownIdsAre404() {
        when(expenses.delete(anyLong())).thenReturn(false);
        when(otherIncome.update(eq(7L), org.mockito.ArgumentMatchers.any(), anyLong(), anyString())).thenReturn(false);
        when(goals.find(2027)).thenReturn(Optional.empty());

        given().when().delete("/api/expenses/99").then().statusCode(404)
                .contentType(startsWith("application/problem+json"));
        given().contentType(ContentType.JSON)
                .body("{\"receivedOn\":\"2027-03-01\",\"amount\":5,\"note\":\"x\"}")
                .when().put("/api/other-incomes/7").then().statusCode(404);
        given().when().get("/api/invest-goals/2027").then().statusCode(404);
    }

    @Test
    void databaseDownIs503() {
        when(categories.findAll()).thenThrow(new DataAccessException(new SQLException("Communications link failure", "08S01")));

        given().when().get("/api/categories")
                .then().statusCode(503)
                .contentType(startsWith("application/problem+json"))
                .body("title", equalTo("Service Unavailable"));
    }
}
