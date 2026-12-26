package com.personal.pgf.service.finance;

import com.personal.pgf.dto.finance.Category;
import com.personal.pgf.dto.finance.CategoryTotal;
import com.personal.pgf.dto.finance.Comparison;
import com.personal.pgf.dto.finance.DayTotal;
import com.personal.pgf.dto.finance.GoalProgress;
import com.personal.pgf.dto.finance.Income;
import com.personal.pgf.dto.finance.MonthRow;
import com.personal.pgf.dto.finance.MonthSummary;
import com.personal.pgf.dto.finance.YearRange;
import com.personal.pgf.dto.finance.YearSummary;
import com.personal.pgf.repository.finance.CategoryRepository;
import com.personal.pgf.repository.finance.InvestGoalRepository;
import com.personal.pgf.repository.finance.MainIncomeRepository;
import com.personal.pgf.repository.finance.OtherIncomeRepository;
import com.personal.pgf.repository.finance.SummaryRepository;
import com.personal.pgf.repository.finance.SummaryRepository.DayCategoryTotal;
import com.personal.pgf.repository.finance.SummaryRepository.MonthCategoryTotal;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Builds the month and year summaries. Invest counts as spending in every left-over figure. */
@ApplicationScoped
public class SummaryService {

    static final String INVEST = "invest";

    private final SummaryRepository summaries;
    private final CategoryRepository categories;
    private final MainIncomeRepository mainIncome;
    private final OtherIncomeRepository otherIncome;
    private final InvestGoalRepository goals;
    private final Clock clock;

    public SummaryService(SummaryRepository summaries, CategoryRepository categories, MainIncomeRepository mainIncome,
                          OtherIncomeRepository otherIncome, InvestGoalRepository goals, Clock clock) {
        this.summaries = summaries;
        this.categories = categories;
        this.mainIncome = mainIncome;
        this.otherIncome = otherIncome;
        this.goals = goals;
        this.clock = clock;
    }

    public YearRange years() {
        LocalDate today = LocalDate.now(clock);
        int currentYear = today.getYear();
        return new YearRange(Math.min(summaries.firstYear(currentYear), currentYear), currentYear, today);
    }

    public MonthSummary month(YearMonth month) {
        LocalDate today = LocalDate.now(clock);
        YearMonth current = YearMonth.from(today);
        boolean isPartial = month.equals(current);
        int daysElapsed = month.isAfter(current) ? 0 : isPartial ? today.getDayOfMonth() : month.lengthOfMonth();

        LocalDate from = month.atDay(1);
        LocalDate to = month.plusMonths(1).atDay(1);
        List<String> codes = codes();

        Map<LocalDate, Map<String, Long>> perDay = new HashMap<>();
        Map<String, Long> perCategory = zeroed(codes);
        for (DayCategoryTotal row : summaries.dailyTotals(from, to)) {
            perDay.computeIfAbsent(row.date(), d -> zeroed(codes)).merge(row.categoryCode(), row.total(), Long::sum);
            perCategory.merge(row.categoryCode(), row.total(), Long::sum);
        }
        long spent = sum(perCategory);

        List<DayTotal> byDay = new ArrayList<>(daysElapsed);
        for (int day = 1; day <= daysElapsed; day++) {
            LocalDate date = month.atDay(day);
            Map<String, Long> totals = perDay.getOrDefault(date, zeroed(codes));
            byDay.add(new DayTotal(date, sum(totals), toList(totals)));
        }

        Income income = Income.of(mainIncome.find(month).orElse(0L), otherIncome.total(from, to));

        YearMonth previous = month.minusMonths(1);
        int days = isPartial ? Math.min(daysElapsed, previous.lengthOfMonth()) : previous.lengthOfMonth();
        long previousSpent = days == 0 ? 0 : summaries.totalSpent(previous.atDay(1), previous.atDay(days).plusDays(1));
        Double changePercent = previousSpent == 0 ? null : round1((spent - previousSpent) * 100.0 / previousSpent);

        return new MonthSummary(
                month.toString(),
                isPartial,
                daysElapsed,
                income,
                spent,
                income.total() - spent,
                perCategory.getOrDefault(INVEST, 0L),
                daysElapsed == 0 ? 0 : Math.round((double) spent / daysElapsed),
                new Comparison(previous.toString(), days, previousSpent, changePercent),
                toList(perCategory),
                byDay);
    }

    public YearSummary year(int year) {
        YearMonth current = YearMonth.now(clock);
        List<String> codes = codes();

        Map<Integer, Map<String, Long>> perMonth = new HashMap<>();
        for (MonthCategoryTotal row : summaries.monthlyTotals(year)) {
            perMonth.computeIfAbsent(row.month(), m -> zeroed(codes)).merge(row.categoryCode(), row.total(), Long::sum);
        }
        Map<Integer, Long> mains = mainIncome.findByYear(year);
        Map<Integer, Long> others = otherIncome.monthlyTotals(year);

        List<MonthRow> months = new ArrayList<>(12);
        long main = 0;
        long other = 0;
        long spent = 0;
        long invested = 0;
        for (int m = 1; m <= 12; m++) {
            YearMonth ym = YearMonth.of(year, m);
            Map<String, Long> totals = perMonth.getOrDefault(m, zeroed(codes));
            Income income = Income.of(mains.getOrDefault(m, 0L), others.getOrDefault(m, 0L));
            long monthSpent = sum(totals);
            months.add(new MonthRow(ym.toString(), ym.isAfter(current), income, monthSpent,
                    income.total() - monthSpent, toList(totals)));
            main += income.main();
            other += income.other();
            spent += monthSpent;
            invested += totals.getOrDefault(INVEST, 0L);
        }

        Income income = Income.of(main, other);
        long investedTotal = invested;
        GoalProgress goal = goals.find(year).map(amount -> progress(amount, investedTotal)).orElse(null);
        return new YearSummary(year, year == current.getYear(), income, spent, income.total() - spent,
                invested, goal, months);
    }

    static GoalProgress progress(long goal, long invested) {
        return new GoalProgress(goal, round1(invested * 100.0 / goal), Math.max(0, goal - invested), invested >= goal);
    }

    private List<String> codes() {
        return categories.findAll().stream().map(Category::code).toList();
    }

    /** Category totals in display order, all set to 0. */
    private static Map<String, Long> zeroed(List<String> codes) {
        Map<String, Long> totals = new LinkedHashMap<>();
        codes.forEach(code -> totals.put(code, 0L));
        return totals;
    }

    private static List<CategoryTotal> toList(Map<String, Long> totals) {
        return totals.entrySet().stream().map(e -> new CategoryTotal(e.getKey(), e.getValue())).toList();
    }

    private static long sum(Map<String, Long> totals) {
        return totals.values().stream().mapToLong(Long::longValue).sum();
    }

    private static double round1(double value) {
        return Math.round(value * 10) / 10.0;
    }
}
