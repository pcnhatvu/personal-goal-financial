package com.personal.pgf.resource.finance;

import com.personal.pgf.dto.finance.Expense;
import com.personal.pgf.dto.finance.ExpenseInput;
import com.personal.pgf.service.finance.ExpenseService;
import com.personal.pgf.util.Periods;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.core.UriInfo;

import java.util.List;

@Path("/api/expenses")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class ExpenseResource {

    private final ExpenseService service;

    public ExpenseResource(ExpenseService service) {
        this.service = service;
    }

    @GET
    public List<Expense> list(@QueryParam("month") String month, @QueryParam("category") String category) {
        return service.list(Periods.month(month), category == null || category.isBlank() ? null : category);
    }

    @POST
    public Response create(@Valid @NotNull ExpenseInput input, @Context UriInfo uri) {
        Expense created = service.create(input);
        return Response.created(uri.getAbsolutePathBuilder().path(String.valueOf(created.id())).build())
                .entity(created)
                .build();
    }

    @DELETE
    @Path("/{id}")
    public void delete(@PathParam("id") long id) {
        service.delete(id);
    }
}
