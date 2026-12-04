package de.fintrace.subscription;

import de.fintrace.subscription.SubscriptionDtos.SubscriptionRequest;
import de.fintrace.subscription.SubscriptionDtos.SubscriptionResponse;
import de.fintrace.subscription.SubscriptionDtos.Summary;
import jakarta.validation.Valid;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.core.Response;
import java.net.URI;
import java.util.List;

@Path("/api/subscriptions")
public class SubscriptionResource {

    private final SubscriptionService service;

    public SubscriptionResource(SubscriptionService service) {
        this.service = service;
    }

    @GET
    public List<SubscriptionResponse> list() {
        return service.list();
    }

    @GET
    @Path("/summary")
    public Summary summary() {
        return service.summary();
    }

    @POST
    public Response create(@Valid SubscriptionRequest request) {
        SubscriptionResponse created = service.create(request);
        return Response.created(URI.create("/api/subscriptions/" + created.id())).entity(created).build();
    }

    @PUT
    @Path("/{id}")
    public SubscriptionResponse update(@PathParam("id") long id, @Valid SubscriptionRequest request) {
        return service.update(id, request);
    }

    @DELETE
    @Path("/{id}")
    public void delete(@PathParam("id") long id) {
        service.delete(id);
    }
}
