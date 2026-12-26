package com.personal.pgf.service.finance;

import com.personal.pgf.dto.finance.Category;
import com.personal.pgf.dto.finance.CategoryTotal;
import com.personal.pgf.dto.finance.MonthSummary;
import com.personal.pgf.dto.finance.YearSummary;
import com.personal.pgf.repository.finance.CategoryRepository;
import com.personal.pgf.repository.finance.InvestGoalRepository;
import com.personal.pgf.repository.finance.MainIncomeRepository;
import com.personal.pgf.repository.finance.OtherIncomeRepository;
import com.personal.pgf.repository.finance.SummaryRepository;
import com.personal.pgf.repository.finance.SummaryRepository.DayCategoryTotal;
import com.personal.pgf.repository.finance.SummaryRepository.MonthCategoryTotal;
import com.personal.pgf.support.FixedClockProducer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SummaryServiceTest {

    private final SummaryRepository summaries = mock(SummaryRepository.class);
    private final CategoryRepository categories = mock(CategoryRepository.class);
    private final MainIncomeRepository mainIncome = mock(MainIncomeRepository.class);
    private final OtherIncomeRepository otherIncome = mock(OtherIncomeRepository.class);
    private final InvestGoalRepository goals = mock(InvestGoalRepository.class);
    private final SummaryService service = new SummaryService(summaries, categories, mainIncome, otherIncome, goals,
            FixedClockProducer.clock());

    @BeforeEach
    void setUp() {
        when(categories.findAll()).thenReturn(List.of(
                new Category("eat", "Eat", "", false), new Category("move", "Move", "", false),
                new Category("invest", "Invest", "", true), new Category("mandatory", "Mandatory", "", true),
                new Category("incurred", "Incurred", "", false), new Category("others", "Others", "", false)));
        when(mainIncome.find(any())).thenReturn(Optional.empty());
        when(mainIncome.findByYear(any(Integer.class))).thenReturn(Map.of());
        when(otherIncome.monthlyTotals(any(Integer.class))).thenReturn(Map.of());
    }

    @Test
    void currentMonthIsPartialAndComparesTheSameNumberOfDays() {
        YearMonth march = YearMonth.of(2027, 3);
        when(summaries.dailyTotals(march.atDay(1), march.atDay(31).plusDays(1))).thenReturn(List.of(
                new DayCategoryTotal(LocalDate.of(2027, 3, 2), "eat", 100_000),
                new DayCategoryTotal(LocalDate.of(2027, 3, 2), "invest", 1_000_000),
                new DayCategoryTotal(LocalDate.of(2027, 3, 10), "eat", 50_000)));
        when(mainIncome.find(march)).thenReturn(Optional.of(30_000_000L));
        when(otherIncome.total(any(), any())).thenReturn(2_000_000L);
        when(summaries.totalSpent(LocalDate.of(2027, 2, 1), LocalDate.of(2027, 2, 16))).thenReturn(1_000_000L);

        MonthSummary s = service.month(march);

        assertTrue(s.isPartial());
        assertEquals(15, s.daysElapsed());
        assertEquals(1_150_000, s.spent());
        assertEquals(1_000_000, s.invested());
        assertEquals(32_000_000, s.income().total());
        assertEquals(32_000_000 - 1_150_000, s.leftOver());
        assertEquals(Math.round(1_150_000 / 15.0), s.dailyAverage());
        assertEquals(15, s.comparison().days());
        assertEquals("2027-02", s.comparison().previousMonth());
        assertEquals(15.0, s.comparison().changePercent());
        assertEquals(15, s.byDay().size());
        assertEquals(1_100_000, s.byDay().get(1).total());
        assertEquals(6, s.byDay().get(0).byCategory().size());
        assertEquals(List.of("eat", "move", "invest", "mandatory", "incurred", "others"),
                s.byCategory().stream().map(CategoryTotal::code).toList());
        assertEquals(150_000, s.byCategory().get(0).total());
    }

    @Test
    void pastMonthComparesWholePreviousMonthAndHasNullChangeWhenNothingWasSpent() {
        MonthSummary s = service.month(YearMonth.of(2027, 2));

        assertFalse(s.isPartial());
        assertEquals(28, s.daysElapsed());
        assertEquals(31, s.comparison().days());
        assertNull(s.comparison().changePercent());
        assertEquals(28, s.byDay().size());
    }

    @Test
    void futureMonthHasNoElapsedDaysAndSkipsComparisonQuery() {
        YearMonth may = YearMonth.of(2027, 5);
        MonthSummary s = service.month(may);

        assertEquals(0, s.daysElapsed());
        assertEquals(0, s.dailyAverage());
        assertTrue(s.byDay().isEmpty());
        assertEquals(30, s.comparison().days());
    }

    @Test
    void yearSummaryAddsUpMonthsAndGoalProgress() {
        when(summaries.monthlyTotals(2027)).thenReturn(List.of(
                new MonthCategoryTotal(1, "invest", 2_000_000),
                new MonthCategoryTotal(1, "eat", 500_000),
                new MonthCategoryTotal(3, "invest", 1_000_000)));
        when(mainIncome.findByYear(2027)).thenReturn(Map.of(1, 30_000_000L, 2, 30_000_000L));
        when(otherIncome.monthlyTotals(2027)).thenReturn(Map.of(2, 1_000_000L));
        when(goals.find(2027)).thenReturn(Optional.of(400_000_000L));

        YearSummary y = service.year(2027);

        assertTrue(y.isPartial());
        assertEquals(61_000_000, y.income().total());
        assertEquals(3_500_000, y.spent());
        assertEquals(3_000_000, y.invested());
        assertEquals(57_500_000, y.leftOver());
        assertEquals(0.8, y.investGoal().percent());
        assertEquals(397_000_000, y.investGoal().remaining());
        assertFalse(y.investGoal().reached());
        assertEquals(12, y.months().size());
        assertFalse(y.months().get(2).isFuture());
        assertTrue(y.months().get(3).isFuture());
        assertEquals(27_500_000, y.months().get(0).leftOver());
    }

    @Test
    void goalIsReachedWhenInvestedMeetsIt() {
        var p = SummaryService.progress(1_000, 1_500);
        assertEquals(150.0, p.percent());
        assertEquals(0, p.remaining());
        assertTrue(p.reached());
    }

    @Test
    void yearWithoutGoalHasNullGoal() {
        when(summaries.monthlyTotals(2026)).thenReturn(List.of());
        when(goals.find(2026)).thenReturn(Optional.empty());

        YearSummary y = service.year(2026);

        assertFalse(y.isPartial());
        assertNull(y.investGoal());
        assertTrue(y.months().stream().noneMatch(m -> m.isFuture()));
    }

    @Test
    void firstYearNeverExceedsCurrentYear() {
        when(summaries.firstYear(2027)).thenReturn(2026);
        assertEquals(2026, service.years().firstYear());
        verify(summaries, never()).totalSpent(any(), any());
    }
}
