package com.personal.pgf.resource.finance;

import com.personal.pgf.dto.finance.YearRange;
import com.personal.pgf.service.finance.SummaryService;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

@Path("/api/years")
@Produces(MediaType.APPLICATION_JSON)
public class YearResource {

    private final SummaryService service;

    public YearResource(SummaryService service) {
        this.service = service;
    }

    @GET
    public YearRange years() {
        return service.years();
    }
}
