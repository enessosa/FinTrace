package de.fintrace.reminder;

import de.fintrace.common.ApiException;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import java.io.IOException;
import org.jboss.logging.Logger;

@Path("/api/notifications")
public class NotificationResource {

    private static final Logger LOG = Logger.getLogger(NotificationResource.class);

    /** @param enabled ntfy ist auf dem Server eingerichtet */
    public record Status(boolean enabled) {
    }

    private final Ntfy ntfy;

    public NotificationResource(Ntfy ntfy) {
        this.ntfy = ntfy;
    }

    @GET
    public Status status() {
        return new Status(ntfy.enabled());
    }

    @POST
    @Path("/test")
    public void test() throws InterruptedException {
        if (!ntfy.enabled()) {
            throw ApiException.conflict("Auf dem Server ist kein ntfy eingerichtet");
        }
        try {
            ntfy.send("Test von FinTrace", "Benachrichtigungen funktionieren.");
        } catch (IOException e) {
            LOG.warn("Testnachricht nicht verschickt", e);
            throw new ApiException(502, "ntfy hat die Nachricht nicht angenommen, Details stehen im Backend-Log");
        }
    }
}
