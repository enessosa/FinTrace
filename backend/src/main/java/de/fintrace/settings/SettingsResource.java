package de.fintrace.settings;

import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;

@Path("/api/settings")
public class SettingsResource {

    @GET
    public SettingsDto get() {
        return SettingsDto.of(Settings.get());
    }

    @PUT
    @Transactional
    public void update(@NotNull @Valid SettingsDto request) {
        request.applyTo(Settings.get());
    }
}
