package de.fintrace.month;

import de.fintrace.common.ApiException;
import de.fintrace.month.MonthDtos.AmountsRequest;
import de.fintrace.month.MonthDtos.BalanceRequest;
import de.fintrace.month.MonthDtos.EntryRequest;
import de.fintrace.month.MonthDtos.EntryResponse;
import de.fintrace.month.MonthDtos.MonthPlan;
import de.fintrace.month.MonthDtos.ReserveRequest;
import de.fintrace.month.MonthDtos.ReserveResponse;
import jakarta.validation.Valid;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Response;
import java.net.URI;
import java.time.DateTimeException;
import java.time.YearMonth;
import java.util.List;

@Path("/api")
public class MonthResource {

    private static final int MAX_MONTHS = 24;

    private final MonthService service;

    public MonthResource(MonthService service) {
        this.service = service;
    }

    @GET
    @Path("/months/{month}")
    public List<MonthPlan> plans(@PathParam("month") String month,
            @QueryParam("count") @DefaultValue("1") int count) {
        if (count < 1 || count > MAX_MONTHS) {
            throw ApiException.badRequest("count muss zwischen 1 und " + MAX_MONTHS + " liegen");
        }
        return service.plans(parse(month), count);
    }

    @PUT
    @Path("/months/{month}/amounts")
    public void saveAmounts(@PathParam("month") String month, @Valid AmountsRequest request) {
        service.saveAmounts(parse(month), request);
    }

    @PUT
    @Path("/months/{month}/balance")
    public void saveBalance(@PathParam("month") String month, @Valid BalanceRequest request) {
        service.saveBalance(parse(month), request);
    }

    @DELETE
    @Path("/months/{month}/balance")
    public void deleteBalance(@PathParam("month") String month) {
        service.deleteBalance(parse(month));
    }

    @POST
    @Path("/month-entries")
    public Response createEntry(@Valid EntryRequest request) {
        EntryResponse created = service.createEntry(request);
        return Response.created(URI.create("/api/month-entries/" + created.id())).entity(created).build();
    }

    @PUT
    @Path("/month-entries/{id}")
    public EntryResponse updateEntry(@PathParam("id") long id, @Valid EntryRequest request) {
        return service.updateEntry(id, request);
    }

    @DELETE
    @Path("/month-entries/{id}")
    public void deleteEntry(@PathParam("id") long id) {
        service.deleteEntry(id);
    }

    @GET
    @Path("/reserves")
    public List<ReserveResponse> reserves() {
        return service.reserves();
    }

    @POST
    @Path("/reserves")
    public Response createReserve(@Valid ReserveRequest request) {
        ReserveResponse created = service.createReserve(request);
        return Response.created(URI.create("/api/reserves/" + created.id())).entity(created).build();
    }

    @PUT
    @Path("/reserves/{id}")
    public ReserveResponse updateReserve(@PathParam("id") long id, @Valid ReserveRequest request) {
        return service.updateReserve(id, request);
    }

    @DELETE
    @Path("/reserves/{id}")
    public void deleteReserve(@PathParam("id") long id) {
        service.deleteReserve(id);
    }

    private static YearMonth parse(String month) {
        try {
            return YearMonth.parse(month);
        } catch (DateTimeException e) {
            throw ApiException.badRequest("Monat im Format JJJJ-MM erwartet");
        }
    }
}
