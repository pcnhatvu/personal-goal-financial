package com.personal.pgf.service.goals;

import com.personal.pgf.dto.goals.Goal;
import com.personal.pgf.dto.goals.GoalYearSummary;
import com.personal.pgf.dto.goals.GoalYearSummary.Counts;
import com.personal.pgf.dto.goals.GoalYearSummary.GoalHours;
import com.personal.pgf.dto.goals.GoalYearSummary.GoalMonth;
import com.personal.pgf.dto.goals.GoalYearSummary.GoalRef;
import com.personal.pgf.dto.goals.GoalYearSummary.GoalTime;
import com.personal.pgf.dto.goals.GoalYearSummary.Hours;
import com.personal.pgf.dto.goals.GoalYearSummary.NextDeadline;
import com.personal.pgf.dto.goals.GoalYearSummary.Time;
import com.personal.pgf.dto.goals.GoalYearSummary.TodoCount;
import com.personal.pgf.repository.goals.GoalTimeLogRepository;
import com.personal.pgf.repository.goals.GoalTimeLogRepository.GoalMonthHours;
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
        double logged = yearly.stream().mapToDouble(Goal::loggedHours).sum();
        // Only goals with an hour target count towards the planned hours and the percentage.
        List<Goal> targeted = yearly.stream().filter(g -> g.targetHours() != null).toList();
        int planned = targeted.stream().mapToInt(Goal::targetHours).sum();
        double loggedTowardPlan = targeted.stream().mapToDouble(Goal::loggedHours).sum();
        Double percent = planned > 0 ? GoalCalculator.round1(loggedTowardPlan * 100 / planned) : null;
        int todosDone = all.stream().mapToInt(Goal::todosDone).sum();
        int todosTotal = all.stream().mapToInt(Goal::todosTotal).sum();
        NextDeadline next = deadline.stream()
                .filter(g -> !"done".equals(g.due().state()))
                .min(Comparator.comparing(Goal::deadline).thenComparingLong(Goal::id))
                .map(g -> new NextDeadline(g.id(), g.title(), g.deadline(), g.due().daysLeft(), g.due().state()))
                .orElse(null);

        Map<Long, Map<Integer, Double>> hours = new HashMap<>();
        for (GoalMonthHours h : logs.monthlyHours(year)) {
            hours.computeIfAbsent(h.goalId(), k -> new HashMap<>()).put(h.month(), h.hours());
        }
        YearMonth thisMonth = YearMonth.from(today);
        return new GoalYearSummary(year, year == today.getYear(),
                new Counts(all.size(), yearly.size(), deadline.size(), completed),
                new Hours(logged, planned, percent),
                new TodoCount(todosDone, todosTotal),
                next,
                // Check-in goals have no hours, so they stay out of the time panels.
                new Time(time(year, targeted, hours, thisMonth), time(year, deadline, hours, thisMonth)));
    }

    /** One panel: the goals in list order (their colour index) and 12 months of hours per goal, most hours first. */
    private static GoalTime time(int year, List<Goal> list, Map<Long, Map<Integer, Double>> hours, YearMonth thisMonth) {
        List<GoalRef> refs = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            refs.add(new GoalRef(list.get(i).id(), list.get(i).title(), i));
        }
        List<GoalMonth> months = new ArrayList<>();
        for (int m = 1; m <= 12; m++) {
            int month = m;
            List<GoalHours> byGoal = list.stream()
                    .map(g -> new GoalHours(g.id(), hours.getOrDefault(g.id(), Map.of()).getOrDefault(month, 0.0)))
                    .filter(h -> h.hours() > 0)
                    .sorted(Comparator.comparingDouble(GoalHours::hours).reversed())
                    .toList();
            YearMonth ym = YearMonth.of(year, m);
            months.add(new GoalMonth(ym.toString(), ym.isAfter(thisMonth), byGoal.stream().mapToDouble(GoalHours::hours).sum(), byGoal));
        }
        return new GoalTime(refs, months);
    }
}
