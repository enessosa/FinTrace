package de.fintrace.investment;

import de.fintrace.investment.PlanModel.EtfRequest;
import de.fintrace.investment.PlanModel.PlanRequest;
import de.fintrace.investment.PlanModel.PlanResponse;
import de.fintrace.investment.PlanModel.SimulationRequest;
import de.fintrace.investment.PlanModel.SimulationResult;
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

@Path("/api")
public class InvestmentResource {

    private final EtfCatalog catalog;
    private final SimulationService simulation;
    private final InvestmentPlanService plans;

    public InvestmentResource(EtfCatalog catalog, SimulationService simulation, InvestmentPlanService plans) {
        this.catalog = catalog;
        this.simulation = simulation;
        this.plans = plans;
    }

    @GET
    @Path("/etfs")
    public List<Etf> etfs() {
        return catalog.all();
    }

    @POST
    @Path("/etfs")
    public Response createEtf(@Valid EtfRequest request) {
        Etf created = catalog.create(request);
        return Response.created(URI.create("/api/etfs/" + created.isin)).entity(created).build();
    }

    @PUT
    @Path("/etfs/{isin}")
    public Etf updateEtf(@PathParam("isin") String isin, @Valid EtfRequest request) {
        return catalog.update(isin, request);
    }

    @DELETE
    @Path("/etfs/{isin}")
    public void deleteEtf(@PathParam("isin") String isin) {
        catalog.delete(isin);
    }

    @POST
    @Path("/simulations")
    public SimulationResult simulate(@Valid SimulationRequest request) {
        return simulation.simulate(request);
    }

    @GET
    @Path("/investment-plans")
    public List<PlanResponse> list() {
        return plans.list();
    }

    @GET
    @Path("/investment-plans/{id}")
    public PlanResponse get(@PathParam("id") long id) {
        return plans.get(id);
    }

    @GET
    @Path("/investment-plans/{id}/simulation")
    public SimulationResult simulatePlan(@PathParam("id") long id) {
        return plans.simulate(id);
    }

    @POST
    @Path("/investment-plans")
    public Response create(@Valid PlanRequest request) {
        PlanResponse created = plans.create(request);
        return Response.created(URI.create("/api/investment-plans/" + created.id())).entity(created).build();
    }

    @PUT
    @Path("/investment-plans/{id}")
    public PlanResponse update(@PathParam("id") long id, @Valid PlanRequest request) {
        return plans.update(id, request);
    }

    @DELETE
    @Path("/investment-plans/{id}")
    public void delete(@PathParam("id") long id) {
        plans.delete(id);
    }
}
