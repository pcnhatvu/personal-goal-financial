package com.personal.pgf.resource.goals;

import com.personal.pgf.dto.goals.GoalYearSummary;
import com.personal.pgf.service.goals.GoalSummaryService;
import com.personal.pgf.util.Periods;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

@Path("/api/goals/summaries")
@Produces(MediaType.APPLICATION_JSON)
public class GoalSummaryResource {

    private final GoalSummaryService service;

    public GoalSummaryResource(GoalSummaryService service) {
        this.service = service;
    }

    @GET
    @Path("/years/{year}")
    public GoalYearSummary year(@PathParam("year") String year) {
        return service.year(Periods.year(year));
    }
}
