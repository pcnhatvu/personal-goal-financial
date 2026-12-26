package com.personal.pgf.resource.goals;

import com.personal.pgf.dto.goals.Goal;
import com.personal.pgf.dto.goals.GoalCreateInput;
import com.personal.pgf.dto.goals.GoalUpdateInput;
import com.personal.pgf.dto.goals.GoalYearRange;
import com.personal.pgf.dto.goals.TimeLog;
import com.personal.pgf.dto.goals.TimeLogInput;
import com.personal.pgf.dto.goals.Todo;
import com.personal.pgf.dto.goals.TodoCreateInput;
import com.personal.pgf.dto.goals.TodoUpdateInput;
import com.personal.pgf.service.goals.GoalService;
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

/** Goals with their todos and time logs. Ids are digits only, so /years and /summaries are never read as an id. */
@Path("/api/goals")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class GoalResource {

    private final GoalService service;

    public GoalResource(GoalService service) {
        this.service = service;
    }

    @GET
    @Path("/years")
    public GoalYearRange years() {
        return service.years();
    }

    @GET
    public List<Goal> list(@QueryParam("year") String year, @QueryParam("kind") String kind) {
        return service.list(Periods.year(year), kind);
    }

    @POST
    public Response create(@Valid @NotNull GoalCreateInput input, @Context UriInfo uri) {
        Goal created = service.create(input);
        return created(uri, created.id(), created);
    }

    @GET
    @Path("/{id: \\d+}")
    public Goal get(@PathParam("id") long id) {
        return service.get(id);
    }

    @PUT
    @Path("/{id: \\d+}")
    public Goal update(@PathParam("id") long id, @Valid @NotNull GoalUpdateInput input) {
        return service.update(id, input);
    }

    @DELETE
    @Path("/{id: \\d+}")
    public void delete(@PathParam("id") long id) {
        service.delete(id);
    }

    @POST
    @Path("/{id: \\d+}/todos")
    public Response createTodo(@PathParam("id") long id, @Valid @NotNull TodoCreateInput input, @Context UriInfo uri) {
        Todo created = service.createTodo(id, input);
        return created(uri, created.id(), created);
    }

    @PUT
    @Path("/{id: \\d+}/todos/{todoId: \\d+}")
    public Todo updateTodo(@PathParam("id") long id, @PathParam("todoId") long todoId, @Valid @NotNull TodoUpdateInput input) {
        return service.updateTodo(id, todoId, input);
    }

    @DELETE
    @Path("/{id: \\d+}/todos/{todoId: \\d+}")
    public void deleteTodo(@PathParam("id") long id, @PathParam("todoId") long todoId) {
        service.deleteTodo(id, todoId);
    }

    @GET
    @Path("/{id: \\d+}/time-logs")
    public List<TimeLog> timeLogs(@PathParam("id") long id) {
        return service.listTimeLogs(id);
    }

    @POST
    @Path("/{id: \\d+}/time-logs")
    public Response createTimeLog(@PathParam("id") long id, @Valid @NotNull TimeLogInput input, @Context UriInfo uri) {
        TimeLog created = service.createTimeLog(id, input);
        return created(uri, created.id(), created);
    }

    @DELETE
    @Path("/{id: \\d+}/time-logs/{logId: \\d+}")
    public void deleteTimeLog(@PathParam("id") long id, @PathParam("logId") long logId) {
        service.deleteTimeLog(id, logId);
    }

    /** Ticks a day of a check-in goal as done; returns the goal with its new streak. */
    @PUT
    @Path("/{id: \\d+}/check-ins/{date}")
    public Goal checkIn(@PathParam("id") long id, @PathParam("date") String date) {
        return service.checkIn(id, date);
    }

    @DELETE
    @Path("/{id: \\d+}/check-ins/{date}")
    public Goal undoCheckIn(@PathParam("id") long id, @PathParam("date") String date) {
        return service.undoCheckIn(id, date);
    }

    private static Response created(UriInfo uri, long id, Object entity) {
        return Response.created(uri.getAbsolutePathBuilder().path(String.valueOf(id)).build()).entity(entity).build();
    }
}
