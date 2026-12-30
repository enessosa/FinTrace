package de.fintrace.reminder;

import de.fintrace.account.Account;
import de.fintrace.account.AccountRule;
import de.fintrace.account.AccountSet;
import de.fintrace.month.MonthBalance;
import de.fintrace.month.Reserve;
import de.fintrace.settings.Settings;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.runtime.StartupEvent;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import org.jboss.logging.Logger;

/**
 * Verschickt die Erinnerungen, die in den {@link Settings} an sind:
 * <ul>
 * <li>vor einer Abbuchung das Geld aufs Gehaltskonto überweisen, wenn vom Konto der Rückstellungen nicht direkt
 * abgebucht werden kann.
 * <li>am Monatsende die Kontostände eintragen.
 * </ul>
 */
@ApplicationScoped
public class ReminderService {

    private static final Logger LOG = Logger.getLogger(ReminderService.class);
    private static final int FIRST_HOUR = 6;
    private static final int LAST_HOUR = 21;
    /** So lange wird die Erinnerung am Monatsende nachgeholt, wenn der Versand nicht klappt. */
    private static final int CATCH_UP_DAYS = 2;

    private final Ntfy ntfy;

    ReminderService(Ntfy ntfy) {
        this.ntfy = ntfy;
    }

    void onStart(@Observes StartupEvent event) {
        LOG.info(ntfy.enabled() ? "Erinnerungen über ntfy sind an" : "Erinnerungen sind aus, NTFY_URL fehlt");
    }

    /** Stündlich statt einmal am Tag: So kommt die Nachricht auch, wenn ntfy oder FinTrace morgens nicht lief. */
    @Scheduled(cron = "0 0 * * * ?", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
    void check() throws InterruptedException {
        if (!ntfy.enabled()) {
            return;
        }
        LocalDateTime now = LocalDateTime.now(QuarkusTransaction.requiringNew().call(Settings::get).zone());
        if (now.getHour() >= FIRST_HOUR && now.getHour() <= LAST_HOUR) {
            remind(now);
        }
    }

    void remind(LocalDateTime now) throws InterruptedException {
        Settings settings = QuarkusTransaction.requiringNew().call(Settings::get);
        if (now.getHour() < settings.reminderHour) {
            return;
        }
        if (settings.debitReminder) {
            remindOfDebits(now.toLocalDate(), settings);
        }
        if (settings.balanceReminder) {
            remindOfBalances(now.toLocalDate(), settings);
        }
    }

    private void remindOfDebits(LocalDate today, Settings settings) throws InterruptedException {
        AccountSet accounts = QuarkusTransaction.requiringNew().call(AccountSet::load);
        String to = accounts.income().name;
        List<Reserve> reserves = QuarkusTransaction.requiringNew().call(() -> Reserve.<Reserve>listAll());
        for (Reserve r : reserves) {
            Account from = accounts.resolve(r.accountId, AccountRule.RESERVES);
            if (from == null || from.directDebit) {
                continue;
            }
            LocalDate debit = r.nextDebit(today);
            if (debit == null || debit.isBefore(today) || debit.isAfter(today.plusDays(settings.debitDaysBefore))
                    || debit.equals(r.remindedFor)) {
                continue;
            }
            String amount = settings.formatMoney(r.amount);
            if (send(amount + " auf " + to + " überweisen", "%s ist %s fällig. Bitte %s von %s auf %s überweisen."
                    .formatted(r.name, describe(debit, today, settings.formatLocale()), amount, from.name, to))) {
                QuarkusTransaction.requiringNew().run(() -> Reserve.update("remindedFor = ?1 where id = ?2", debit, r.id));
            }
        }
    }

    private void remindOfBalances(LocalDate today, Settings settings) throws InterruptedException {
        // Nachgeholt wird auch noch Anfang des Monats, für den die Stände gelten
        YearMonth current = YearMonth.from(today);
        for (YearMonth month : List.of(current, current.plusMonths(1))) {
            LocalDate first = month.atDay(1);
            LocalDate reminder = first.minusDays(1L + settings.balanceDaysBefore);
            if (today.isBefore(reminder) || today.isAfter(reminder.plusDays(CATCH_UP_DAYS))
                    || first.equals(settings.balanceRemindedFor)
                    || QuarkusTransaction.requiringNew().call(() -> MonthBalance.count("month", first)) > 0) {
                continue;
            }
            if (send("Kontostände eintragen", "Ist dein Gehalt da? Dann trag die Kontostände für %s in FinTrace ein."
                    .formatted(month.format(DateTimeFormatter.ofPattern("MMMM yyyy", settings.formatLocale()))))) {
                QuarkusTransaction.requiringNew().run(() -> Settings.update("balanceRemindedFor = ?1", first));
            }
        }
    }

    private boolean send(String title, String message) throws InterruptedException {
        try {
            ntfy.send(title, message);
            return true;
        } catch (IOException e) {
            LOG.warn("Erinnerung nicht verschickt, nächster Versuch zur nächsten Stunde", e);
            return false;
        }
    }

    private static String describe(LocalDate day, LocalDate today, Locale locale) {
        if (day.equals(today)) {
            return "heute";
        }
        return day.equals(today.plusDays(1)) ? "morgen" : "am " + day.format(DateTimeFormatter.ofLocalizedPattern("MMdd").localizedBy(locale));
    }
}
