package com.personal.pgf.resource.finance;

import com.personal.pgf.dto.finance.OtherIncome;
import com.personal.pgf.dto.finance.OtherIncomeInput;
import com.personal.pgf.service.finance.IncomeService;
import com.personal.pgf.util.Periods;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.core.UriInfo;

import java.util.List;

@Path("/api/other-incomes")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class OtherIncomeResource {

    private final IncomeService service;

    public OtherIncomeResource(IncomeService service) {
        this.service = service;
    }

    @GET
    public List<OtherIncome> list(@QueryParam("month") String month) {
        return service.listOther(Periods.month(month));
    }

    @POST
    public Response create(@Valid @NotNull OtherIncomeInput input, @Context UriInfo uri) {
        OtherIncome created = service.createOther(input);
        return Response.created(uri.getAbsolutePathBuilder().path(String.valueOf(created.id())).build())
                .entity(created)
                .build();
    }

    @PUT
    @Path("/{id}")
    public OtherIncome update(@PathParam("id") long id, @Valid @NotNull OtherIncomeInput input) {
        return service.updateOther(id, input);
    }

    @DELETE
    @Path("/{id}")
    public void delete(@PathParam("id") long id) {
        service.deleteOther(id);
    }
}
