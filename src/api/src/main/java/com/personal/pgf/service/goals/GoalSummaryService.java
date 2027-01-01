package com.personal.pgf.service.goals;

import com.personal.pgf.dto.goals.Goal;
import com.personal.pgf.dto.goals.GoalYearSummary;
import com.personal.pgf.dto.goals.GoalYearSummary.Counts;
import com.personal.pgf.dto.goals.GoalYearSummary.GoalAmount;
import com.personal.pgf.dto.goals.GoalYearSummary.GoalMonth;
import com.personal.pgf.dto.goals.GoalYearSummary.GoalRef;
import com.personal.pgf.dto.goals.GoalYearSummary.GoalTime;
import com.personal.pgf.dto.goals.GoalYearSummary.NextDeadline;
import com.personal.pgf.dto.goals.GoalYearSummary.TodoCount;
import com.personal.pgf.repository.goals.GoalTimeLogRepository;
import com.personal.pgf.repository.goals.GoalTimeLogRepository.GoalMonthAmount;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Totals for the Goals KPI strip and the "Time on ... goals" panels. */
@ApplicationScoped
public class GoalSummaryService {

    private final GoalService goals;
    private final GoalTimeLogRepository logs;
    private final Clock clock;

    public GoalSummaryService(GoalService goals, GoalTimeLogRepository logs, Clock clock) {
        this.goals = goals;
        this.logs = logs;
        this.clock = clock;
    }

    public GoalYearSummary year(int year) {
        LocalDate today = LocalDate.now(clock);
        List<Goal> all = goals.list(year, null);
        List<Goal> yearly = all.stream().filter(g -> "yearly".equals(g.kind())).toList();
        List<Goal> deadline = all.stream().filter(g -> g.due() != null).toList();

        int completed = (int) (yearly.stream().filter(g -> g.pace() != null && "done".equals(g.pace().status())).count()
                + deadline.stream().filter(g -> "done".equals(g.due().state())).count());
        List<Goal> targeted = yearly.stream().filter(g -> g.targetAmount() != null).toList();
        int todosDone = all.stream().mapToInt(Goal::todosDone).sum();
        int todosTotal = all.stream().mapToInt(Goal::todosTotal).sum();
        NextDeadline next = deadline.stream()
                .filter(g -> !"done".equals(g.due().state()))
                .min(Comparator.comparing(Goal::deadline).thenComparingLong(Goal::id))
                .map(g -> new NextDeadline(g.id(), g.title(), g.deadline(), g.due().daysLeft(), g.due().state()))
                .orElse(null);

        Map<Long, Map<Integer, Double>> amounts = new HashMap<>();
        for (GoalMonthAmount amount : logs.monthlyAmounts(year)) {
            amounts.computeIfAbsent(amount.goalId(), k -> new HashMap<>()).put(amount.month(), amount.amount());
        }
        YearMonth thisMonth = YearMonth.from(today);
        return new GoalYearSummary(year, year == today.getYear(),
                new Counts(all.size(), yearly.size(), deadline.size(), completed),
                new TodoCount(todosDone, todosTotal),
                next,
                time(year, java.util.stream.Stream.concat(deadline.stream(), targeted.stream()).toList(), amounts, thisMonth));
    }

    /** One panel with each goal's monthly amount kept separate, in goal-list order. */
    private static GoalTime time(int year, List<Goal> list, Map<Long, Map<Integer, Double>> amounts, YearMonth thisMonth) {
        List<GoalRef> refs = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            refs.add(new GoalRef(list.get(i).id(), list.get(i).title(), list.get(i).unit(), i));
        }
        List<GoalMonth> months = new ArrayList<>();
        for (int m = 1; m <= 12; m++) {
            int month = m;
            List<GoalAmount> byGoal = list.stream()
                    .map(g -> new GoalAmount(g.id(), amounts.getOrDefault(g.id(), Map.of()).getOrDefault(month, 0.0)))
                    .filter(amount -> amount.amount() > 0)
                    .toList();
            YearMonth ym = YearMonth.of(year, m);
            months.add(new GoalMonth(ym.toString(), ym.isAfter(thisMonth), byGoal));
        }
        return new GoalTime(refs, months);
    }
}
