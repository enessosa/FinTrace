package de.fintrace.settings;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Currency;
import java.util.Locale;

/** Die eine Zeile mit allen Einstellungen, angelegt von Flyway. */
@Entity
@Table(name = "settings")
public class Settings extends PanacheEntityBase {

    public static final long ID = 1;

    @Id
    public Long id;

    /** Vor Abbuchungen ans Überweisen aufs Gehaltskonto erinnern. */
    @Column(name = "debit_reminder", nullable = false)
    public boolean debitReminder;

    @Column(name = "debit_days_before", nullable = false)
    public int debitDaysBefore;

    /** Am Monatsende ans Eintragen der Kontostände erinnern. */
    @Column(name = "balance_reminder", nullable = false)
    public boolean balanceReminder;

    /** Tage vor dem letzten Tag des Monats. */
    @Column(name = "balance_days_before", nullable = false)
    public int balanceDaysBefore;

    /** Ab dieser Uhrzeit kommen Nachrichten. */
    @Column(name = "reminder_hour", nullable = false)
    public int reminderHour;

    /** Ab diesem Tag plant die Oberfläche den nächsten Monat. */
    @Column(name = "planning_day", nullable = false)
    public int planningDay;

    /** So viele Tage vorher steht Fälliges unter „Zu tun“. */
    @Column(name = "due_soon_days", nullable = false)
    public int dueSoonDays;

    /** Danach gilt ein Marktpreis als veraltet. */
    @Column(name = "stale_months", nullable = false)
    public int staleMonths;

    /** Monat, für den zuletzt ans Eintragen erinnert wurde (erster Tag). */
    @Column(name = "balance_reminded_for")
    public LocalDate balanceRemindedFor;

    @Column(name = "time_zone", nullable = false, length = 64)
    public String timeZone;

    /** Zahlen- und Datumsformat, z. B. {@code de-DE}. */
    @Column(nullable = false, length = 35)
    public String locale;

    /** ISO-Code. Beträge werden beim Wechsel nicht umgerechnet. */
    @Column(nullable = false, length = 3)
    public String currency;

    public static Settings get() {
        return findById(ID);
    }

    public ZoneId zone() {
        return ZoneId.of(timeZone);
    }

    public Locale formatLocale() {
        return Locale.forLanguageTag(locale);
    }

    public String formatMoney(BigDecimal amount) {
        NumberFormat format = NumberFormat.getCurrencyInstance(formatLocale());
        format.setCurrency(Currency.getInstance(currency));
        return format.format(amount);
    }

    /** Heutiges Datum in der eingestellten Zeitzone. */
    public static LocalDate today() {
        return LocalDate.now(get().zone());
    }
}
