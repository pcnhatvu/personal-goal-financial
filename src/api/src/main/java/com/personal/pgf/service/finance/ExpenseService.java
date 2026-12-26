package com.personal.pgf.service.finance;

import com.personal.pgf.dto.finance.Expense;
import com.personal.pgf.dto.finance.ExpenseInput;
import com.personal.pgf.error.ApiException;
import com.personal.pgf.repository.finance.CategoryRepository;
import com.personal.pgf.repository.finance.ExpenseRepository;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@ApplicationScoped
public class ExpenseService {

    private final ExpenseRepository expenses;
    private final CategoryRepository categories;
    private final Clock clock;

    public ExpenseService(ExpenseRepository expenses, CategoryRepository categories, Clock clock) {
        this.expenses = expenses;
        this.categories = categories;
        this.clock = clock;
    }

    public List<Expense> list(YearMonth month, String categoryCode) {
        if (categoryCode != null) {
            requireCategory("category", categoryCode);
        }
        return expenses.findInRange(month.atDay(1), month.plusMonths(1).atDay(1), categoryCode);
    }

    public Expense create(ExpenseInput input) {
        if (input.spentOn().isAfter(LocalDate.now(clock))) {
            throw ApiException.badRequest("spentOn", "must not be in the future");
        }
        requireCategory("categoryCode", input.categoryCode());
        String note = input.note() == null || input.note().isBlank() ? null : input.note().trim();
        long id = expenses.insert(input.spentOn(), input.amount(), input.categoryCode(), note);
        return new Expense(id, input.spentOn(), input.amount(), input.categoryCode(), note);
    }

    public void delete(long id) {
        if (!expenses.delete(id)) {
            throw ApiException.notFound("Expense " + id + " does not exist.");
        }
    }

    private void requireCategory(String field, String code) {
        if (!categories.exists(code)) {
            throw ApiException.badRequest(field, "is not a known category");
        }
    }
}
