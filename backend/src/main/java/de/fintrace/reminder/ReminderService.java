package de.fintrace.reminder;

import de.fintrace.month.Reserve;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.runtime.StartupEvent;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import java.io.IOException;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import org.jboss.logging.Logger;

/**
 * Erinnert am Tag vor einer Abbuchung daran, das Geld vom Rückstellungskonto auf Main zu überweisen. Das
 * Rückstellungskonto ist ein Sparkonto, von dem nicht direkt abgebucht werden kann.
 */
@ApplicationScoped
public class ReminderService {

    private static final Logger LOG = Logger.getLogger(ReminderService.class);
    private static final String ZONE = "Europe/Berlin";

    private final Ntfy ntfy;

    ReminderService(Ntfy ntfy) {
        this.ntfy = ntfy;
    }

    void onStart(@Observes StartupEvent event) {
        LOG.info(ntfy.enabled() ? "Erinnerungen über ntfy sind an" : "Erinnerungen sind aus, NTFY_URL fehlt");
    }

    /** Stündlich statt einmal am Tag: So kommt die Nachricht auch, wenn ntfy oder FinTrace morgens nicht lief. */
    @Scheduled(cron = "0 0 9-20 * * ?", timeZone = ZONE, concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
    void check() throws InterruptedException {
        if (ntfy.enabled()) {
            remind(LocalDate.now(ZoneId.of(ZONE)));
        }
    }

    void remind(LocalDate today) throws InterruptedException {
        for (Reserve r : QuarkusTransaction.requiringNew().call(() -> Reserve.<Reserve>listAll())) {
            LocalDate debit = r.nextDebit(today);
            if (debit == null || debit.isBefore(today) || debit.isAfter(today.plusDays(1)) || debit.equals(r.remindedFor)) {
                continue;
            }
            String amount = NumberFormat.getCurrencyInstance(Locale.GERMANY).format(r.amount);
            try {
                ntfy.send(amount + " auf Main überweisen", "%s ist %s fällig. Bitte %s von Rückstellungen auf Main überweisen."
                        .formatted(r.name, debit.equals(today) ? "heute" : "morgen", amount));
            } catch (IOException e) {
                LOG.warnf("Erinnerung an Rückstellung %d nicht verschickt, nächster Versuch in einer Stunde: %s", r.id, e);
                continue;
            }
            QuarkusTransaction.requiringNew().run(() -> Reserve.update("remindedFor = ?1 where id = ?2", debit, r.id));
        }
    }
}
