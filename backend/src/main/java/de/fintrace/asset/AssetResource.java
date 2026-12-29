package de.fintrace.asset;

import de.fintrace.asset.AssetDtos.AssetRequest;
import de.fintrace.asset.AssetDtos.AssetResponse;
import de.fintrace.asset.AssetDtos.BalanceSheet;
import jakarta.validation.Valid;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.core.Response;
import java.net.URI;

@Path("/api")
public class AssetResource {

    private final AssetService service;

    public AssetResource(AssetService service) {
        this.service = service;
    }

    @GET
    @Path("/balance-sheet")
    public BalanceSheet balanceSheet() {
        return service.balanceSheet();
    }

    @POST
    @Path("/assets")
    public Response create(@Valid AssetRequest request) {
        AssetResponse created = service.create(request);
        return Response.created(URI.create("/api/assets/" + created.id())).entity(created).build();
    }

    @PUT
    @Path("/assets/{id}")
    public AssetResponse update(@PathParam("id") long id, @Valid AssetRequest request) {
        return service.update(id, request);
    }

    @DELETE
    @Path("/assets/{id}")
    public void delete(@PathParam("id") long id) {
        service.delete(id);
    }
}
