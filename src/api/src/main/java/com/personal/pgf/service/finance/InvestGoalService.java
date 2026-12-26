package com.personal.pgf.service.finance;

import com.personal.pgf.dto.finance.InvestGoal;
import com.personal.pgf.error.ApiException;
import com.personal.pgf.repository.finance.InvestGoalRepository;
import jakarta.enterprise.context.ApplicationScoped;

@ApplicationScoped
public class InvestGoalService {

    private final InvestGoalRepository goals;

    public InvestGoalService(InvestGoalRepository goals) {
        this.goals = goals;
    }

    public InvestGoal get(int year) {
        return goals.find(year)
                .map(amount -> new InvestGoal(year, amount))
                .orElseThrow(() -> ApiException.notFound("No invest goal is set for " + year + "."));
    }

    public InvestGoal save(int year, long amount) {
        goals.upsert(year, amount);
        return new InvestGoal(year, amount);
    }

    /** Idempotent: removing a goal that isn't set is not an error. */
    public void delete(int year) {
        goals.delete(year);
    }
}
