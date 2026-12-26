package com.personal.pgf.resource.finance;

import com.personal.pgf.dto.finance.InvestGoal;
import com.personal.pgf.dto.finance.PositiveAmountInput;
import com.personal.pgf.service.finance.InvestGoalService;
import com.personal.pgf.util.Periods;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

@Path("/api/invest-goals/{year}")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class InvestGoalResource {

    private final InvestGoalService service;

    public InvestGoalResource(InvestGoalService service) {
        this.service = service;
    }

    @GET
    public InvestGoal get(@PathParam("year") String year) {
        return service.get(Periods.year(year));
    }

    @PUT
    public InvestGoal save(@PathParam("year") String year, @Valid @NotNull PositiveAmountInput input) {
        return service.save(Periods.year(year), input.amount());
    }

    @DELETE
    public void delete(@PathParam("year") String year) {
        service.delete(Periods.year(year));
    }
}
