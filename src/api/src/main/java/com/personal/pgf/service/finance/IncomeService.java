package com.personal.pgf.service.finance;

import com.personal.pgf.dto.finance.MainIncome;
import com.personal.pgf.dto.finance.OtherIncome;
import com.personal.pgf.dto.finance.OtherIncomeInput;
import com.personal.pgf.error.ApiException;
import com.personal.pgf.repository.finance.MainIncomeRepository;
import com.personal.pgf.repository.finance.OtherIncomeRepository;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@ApplicationScoped
public class IncomeService {

    private final MainIncomeRepository mainIncome;
    private final OtherIncomeRepository otherIncome;
    private final Clock clock;

    public IncomeService(MainIncomeRepository mainIncome, OtherIncomeRepository otherIncome, Clock clock) {
        this.mainIncome = mainIncome;
        this.otherIncome = otherIncome;
        this.clock = clock;
    }

    public MainIncome getMain(YearMonth month) {
        return new MainIncome(month.toString(), mainIncome.find(month).orElse(0L));
    }

    public MainIncome saveMain(YearMonth month, long amount) {
        mainIncome.upsert(month, amount);
        return new MainIncome(month.toString(), amount);
    }

    public List<OtherIncome> listOther(YearMonth month) {
        return otherIncome.findInRange(month.atDay(1), month.plusMonths(1).atDay(1));
    }

    public OtherIncome createOther(OtherIncomeInput input) {
        checkDate(input.receivedOn());
        String note = input.note().trim();
        long id = otherIncome.insert(input.receivedOn(), input.amount(), note);
        return new OtherIncome(id, input.receivedOn(), input.amount(), note);
    }

    public OtherIncome updateOther(long id, OtherIncomeInput input) {
        checkDate(input.receivedOn());
        String note = input.note().trim();
        if (!otherIncome.update(id, input.receivedOn(), input.amount(), note)) {
            throw notFound(id);
        }
        return new OtherIncome(id, input.receivedOn(), input.amount(), note);
    }

    public void deleteOther(long id) {
        if (!otherIncome.delete(id)) {
            throw notFound(id);
        }
    }

    private void checkDate(LocalDate receivedOn) {
        if (receivedOn.isAfter(LocalDate.now(clock))) {
            throw ApiException.badRequest("receivedOn", "must not be in the future");
        }
    }

    private static ApiException notFound(long id) {
        return ApiException.notFound("Other income " + id + " does not exist.");
    }
}
