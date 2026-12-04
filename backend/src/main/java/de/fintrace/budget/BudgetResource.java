package de.fintrace.budget;

import de.fintrace.budget.BudgetDtos.CategoryRequest;
import de.fintrace.budget.BudgetDtos.CategoryResponse;
import de.fintrace.budget.BudgetDtos.ItemRequest;
import de.fintrace.budget.BudgetDtos.ItemResponse;
import de.fintrace.budget.BudgetDtos.Summary;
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

@Path("/api/budget")
public class BudgetResource {

    private final BudgetService service;

    public BudgetResource(BudgetService service) {
        this.service = service;
    }

    @GET
    @Path("/summary")
    public Summary summary() {
        return service.summary();
    }

    @GET
    @Path("/categories")
    public List<CategoryResponse> categories() {
        return service.categories();
    }

    @POST
    @Path("/categories")
    public Response createCategory(@Valid CategoryRequest request) {
        CategoryResponse created = service.createCategory(request);
        return Response.created(URI.create("/api/budget/categories/" + created.id())).entity(created).build();
    }

    @PUT
    @Path("/categories/{id}")
    public CategoryResponse updateCategory(@PathParam("id") long id, @Valid CategoryRequest request) {
        return service.updateCategory(id, request);
    }

    @DELETE
    @Path("/categories/{id}")
    public void deleteCategory(@PathParam("id") long id) {
        service.deleteCategory(id);
    }

    @GET
    @Path("/items")
    public List<ItemResponse> items() {
        return service.items();
    }

    @POST
    @Path("/items")
    public Response createItem(@Valid ItemRequest request) {
        ItemResponse created = service.createItem(request);
        return Response.created(URI.create("/api/budget/items/" + created.id())).entity(created).build();
    }

    @PUT
    @Path("/items/{id}")
    public ItemResponse updateItem(@PathParam("id") long id, @Valid ItemRequest request) {
        return service.updateItem(id, request);
    }

    @DELETE
    @Path("/items/{id}")
    public void deleteItem(@PathParam("id") long id) {
        service.deleteItem(id);
    }
}
