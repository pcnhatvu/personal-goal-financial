package com.personal.pgf.resource.finance;

import com.personal.pgf.dto.finance.MonthSummary;
import com.personal.pgf.dto.finance.YearSummary;
import com.personal.pgf.service.finance.SummaryService;
import com.personal.pgf.util.Periods;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

@Path("/api/summaries")
@Produces(MediaType.APPLICATION_JSON)
public class SummaryResource {

    private final SummaryService service;

    public SummaryResource(SummaryService service) {
        this.service = service;
    }

    @GET
    @Path("/months/{month}")
    public MonthSummary month(@PathParam("month") String month) {
        return service.month(Periods.month(month));
    }

    @GET
    @Path("/years/{year}")
    public YearSummary year(@PathParam("year") String year) {
        return service.year(Periods.year(year));
    }
}
