package de.fintrace.reminder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import de.fintrace.month.Reserve;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class ReminderServiceTest {

    private static final LocalDate DEBIT = LocalDate.of(2091, 3, 15);

    @Inject
    ObjectMapper json;

    private final List<JsonNode> messages = new CopyOnWriteArrayList<>();
    private volatile int status = 200;
    private volatile String authorization;
    private HttpServer server;
    private ReminderService reminders;
    private Long id;

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            authorization = exchange.getRequestHeaders().getFirst("Authorization");
            messages.add(json.readTree(exchange.getRequestBody()));
            exchange.sendResponseHeaders(status, -1);
            exchange.close();
        });
        server.start();
        reminders = new ReminderService(new Ntfy(json, Optional.of("http://127.0.0.1:" + server.getAddress().getPort()),
                "fintrace", Optional.of("geheim"), Optional.empty()));
        id = QuarkusTransaction.requiringNew().call(() -> {
            Reserve r = new Reserve();
            r.name = "Erinnerungstest";
            r.amount = new BigDecimal("146.29");
            r.alreadySaved = BigDecimal.ZERO;
            r.startMonth = LocalDate.of(2091, 1, 1);
            r.monthly = true;
            r.debited = true;
            r.debitDay = 15;
            r.persist();
            return r.id;
        });
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
        QuarkusTransaction.requiringNew().run(() -> Reserve.deleteById(id));
    }

    @Test
    void remindsOnceOnTheDayBefore() throws Exception {
        reminders.remind(DEBIT.minusDays(2));
        assertEquals(0, messages.size());

        reminders.remind(DEBIT.minusDays(1));
        reminders.remind(DEBIT.minusDays(1));
        reminders.remind(DEBIT);
        assertEquals(1, messages.size());
        assertEquals("fintrace", messages.getFirst().get("topic").asString());
        assertEquals("146,29 € auf Main überweisen", messages.getFirst().get("title").asString().replace('\u00a0', ' '));
        assertTrue(messages.getFirst().get("message").asString().startsWith("Erinnerungstest ist morgen fällig."));
        assertEquals("Bearer geheim", authorization);

        reminders.remind(DEBIT.plusMonths(1).minusDays(1));
        assertEquals(2, messages.size());
    }

    @Test
    void triesAgainAfterAnError() throws Exception {
        status = 500;
        reminders.remind(DEBIT.minusDays(1));
        status = 200;
        reminders.remind(DEBIT);
        assertEquals(2, messages.size());
        assertTrue(messages.getLast().get("message").asString().contains("heute"));
    }
}
