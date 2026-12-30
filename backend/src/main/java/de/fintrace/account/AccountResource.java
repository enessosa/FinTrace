package de.fintrace.account;

import de.fintrace.account.AccountDtos.AccountRequest;
import de.fintrace.account.AccountDtos.AccountResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import java.util.List;

@Path("/api/accounts")
public class AccountResource {

    private final AccountService service;

    public AccountResource(AccountService service) {
        this.service = service;
    }

    @GET
    public List<AccountResponse> list() {
        return service.list();
    }

    /** Ersetzt alle Konten, die Reihenfolge der Liste gilt. Was fehlt, wird gelöscht. */
    @PUT
    public List<AccountResponse> save(@NotNull List<@NotNull @Valid AccountRequest> request) {
        return service.save(request);
    }
}
