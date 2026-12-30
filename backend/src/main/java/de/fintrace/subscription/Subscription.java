package de.fintrace.subscription;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "subscription")
public class Subscription extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 120)
    public String name;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(name = "billing_cycle", nullable = false, length = 16)
    public BillingCycle billingCycle;

    @Column(length = 80)
    public String category;

    @Column(name = "start_date")
    public LocalDate startDate;

    @Column(nullable = false)
    public boolean active = true;

    @Column(length = 500)
    public String note;

    /** Zugeordnetes Konto, {@code null} für das erste aktive Konto mit passender Regel. */
    @Column(name = "account_id")
    public Long accountId;

    public BigDecimal monthlyCost() {
        return billingCycle.monthly(amount);
    }

    public BigDecimal yearlyCost() {
        return billingCycle.yearly(amount);
    }

    /**
     * Abbuchungen im Monat. Ohne Startdatum ist der Termin unbekannt, dann zählen die
     * durchschnittlichen Monatskosten ({@code date == null}).
     */
    public List<Charge> chargesIn(YearMonth month) {
        if (startDate == null) {
            return List.of(new Charge(name, monthlyCost(), null));
        }
        List<Charge> charges = new ArrayList<>();
        // immer vom Startdatum aus rechnen, sonst wird aus dem 31. nach dem Februar dauerhaft der 28.
        LocalDate date = startDate;
        for (int n = 1; !date.isAfter(month.atEndOfMonth()); n++) {
            if (YearMonth.from(date).equals(month)) {
                charges.add(new Charge(name, amount, date));
            }
            date = billingCycle.paymentDate(startDate, n);
        }
        return charges;
    }

    public record Charge(String name, BigDecimal amount, LocalDate date) {
    }

    public static List<Subscription> listActive() {
        return list("active", true);
    }
}
