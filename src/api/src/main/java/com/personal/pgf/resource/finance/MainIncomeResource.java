package com.personal.pgf.resource.finance;

import com.personal.pgf.dto.finance.AmountInput;
import com.personal.pgf.dto.finance.MainIncome;
import com.personal.pgf.service.finance.IncomeService;
import com.personal.pgf.util.Periods;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

@Path("/api/main-income/{month}")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class MainIncomeResource {

    private final IncomeService service;

    public MainIncomeResource(IncomeService service) {
        this.service = service;
    }

    @GET
    public MainIncome get(@PathParam("month") String month) {
        return service.getMain(Periods.month(month));
    }

    @PUT
    public MainIncome save(@PathParam("month") String month, @Valid @NotNull AmountInput input) {
        return service.saveMain(Periods.month(month), input.amount());
    }
}
