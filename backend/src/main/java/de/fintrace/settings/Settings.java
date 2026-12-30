package de.fintrace.settings;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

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

    public static Settings get() {
        return findById(ID);
    }
}
