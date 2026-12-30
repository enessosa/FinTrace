package de.fintrace.account;

import de.fintrace.account.AccountDtos.AccountResponse;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import java.util.List;

@Path("/api/accounts")
public class AccountResource {

    @GET
    public List<AccountResponse> list() {
        return Account.listOrdered().stream().map(AccountResponse::of).toList();
    }
}
