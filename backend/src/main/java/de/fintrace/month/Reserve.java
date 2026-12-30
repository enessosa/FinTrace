package de.fintrace.month;

import de.fintrace.common.Money;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;

/**
 * Rückstellung. Entweder ein Posten mit Fälligkeit, dessen fehlender Betrag gleichmäßig auf die Monate vom Start bis
 * einschließlich Fälligkeitsmonat verteilt wird, oder eine feste Rücklage, für die jeden Monat derselbe Betrag
 * zurückgelegt wird.
 */
@Entity
@Table(name = "reserve")
public class Reserve extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 120)
    public String name;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal amount;

    /** Feste Rücklage: {@link #amount} geht jeden Monat aufs Konto, es gibt keine Fälligkeit. */
    @Column(nullable = false)
    public boolean monthly;

    /** Nur bei festen Rücklagen: wird jeden Monat abgebucht, sonst sammelt sie sich an. */
    @Column(nullable = false)
    public boolean debited;

    /** Tag im Monat, an dem abgebucht wird; {@code null}, wenn unbekannt. In kürzeren Monaten zählt der letzte Tag. */
    @Column(name = "debit_day")
    public Integer debitDay;

    /** Abbuchung, an die zuletzt erinnert wurde. */
    @Column(name = "reminded_for")
    public LocalDate remindedFor;

    /** Betrag, der beim Anlegen schon auf dem Rückstellungskonto lag. */
    @Column(name = "already_saved", nullable = false, precision = 12, scale = 2)
    public BigDecimal alreadySaved;

    @Column(name = "start_month", nullable = false)
    public LocalDate startMonth;

    /** {@code null} bei festen Rücklagen. */
    @Column(name = "due_month")
    public LocalDate dueMonth;

    @Column(name = "due_date")
    public LocalDate dueDate;

    @Column(name = "paid_on")
    public LocalDate paidOn;

    /** Zugeordnetes Konto, {@code null} für das erste aktive Konto mit passender Regel. */
    @Column(name = "account_id")
    public Long accountId;

    /** Summe aller festen Rücklagen pro Monat. */
    public static BigDecimal monthlyTotal() {
        return Money.of(Reserve.<Reserve>list("monthly", true).stream().map(r -> r.amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    /**
     * Betrag, der am Monatsanfang auf dem Konto sein muss.
     *
     * @param measured für den Monat gibt es eine Bestandsaufnahme: Dann liegt auch das Geld für noch unbezahlte Posten
     *                 aus dem Vormonat noch auf dem Konto
     */
    public BigDecimal neededIn(YearMonth month, YearMonth current, boolean measured) {
        if (month.isBefore(start())) {
            return Money.of(BigDecimal.ZERO);
        }
        if (monthly) {
            return debited ? Money.of(amount) : accumulatedUntil(month);
        }
        boolean paidThisMonth = payoutMonth().equals(month);
        boolean unpaid = measured && paidOn == null;
        return paidThisMonth || unpaid ? savedUntil(month) : balanceAtEndOf(month, current);
    }

    /**
     * Betrag, der am Monatsende noch auf dem Konto liegen muss. Geplant wird mit Zahlung im Fälligkeitsmonat; ist der
     * schon vorbei und nichts bezahlt, bleibt das Geld gebunden.
     */
    public BigDecimal balanceAtEndOf(YearMonth month, YearMonth current) {
        if (month.isBefore(start())) {
            return Money.of(BigDecimal.ZERO);
        }
        if (monthly) {
            return debited ? Money.of(BigDecimal.ZERO) : accumulatedUntil(month);
        }
        boolean gone = paidOn != null
                ? !YearMonth.from(paidOn).isAfter(month)
                : !due().isAfter(month) && !due().isBefore(current);
        return gone ? Money.of(BigDecimal.ZERO) : savedUntil(month);
    }

    /**
     * Tag, an dem das Geld zum Abbuchen gebraucht wird, {@code null} wenn unbekannt oder schon bezahlt. Bei einem
     * überfälligen Posten liegt er in der Vergangenheit.
     */
    public LocalDate nextDebit(LocalDate today) {
        if (!monthly) {
            return paidOn == null ? dueDate : null;
        }
        if (!debited || debitDay == null) {
            return null;
        }
        YearMonth month = YearMonth.from(today);
        if (month.isBefore(start())) {
            month = start();
        }
        LocalDate debit = debitIn(month);
        return debit.isBefore(today) ? debitIn(month.plusMonths(1)) : debit;
    }

    private LocalDate debitIn(YearMonth month) {
        return month.atDay(Math.min(debitDay, month.lengthOfMonth()));
    }

    private BigDecimal accumulatedUntil(YearMonth month) {
        return Money.of(amount.multiply(BigDecimal.valueOf(ChronoUnit.MONTHS.between(start(), month) + 1)));
    }

    /** Monat, in dem das Geld vom Rückstellungskonto abgeht. */
    private YearMonth payoutMonth() {
        return paidOn != null ? YearMonth.from(paidOn) : due();
    }

    YearMonth start() {
        return YearMonth.from(startMonth);
    }

    YearMonth due() {
        return YearMonth.from(dueMonth);
    }

    /** Kumuliert gerechnet, damit die gerundeten Raten zusammen genau den Betrag ergeben. */
    private BigDecimal savedUntil(YearMonth month) {
        long total = ChronoUnit.MONTHS.between(start(), due()) + 1;
        long elapsed = Math.clamp(ChronoUnit.MONTHS.between(start(), month) + 1, 0, total);
        return alreadySaved.add(amount.subtract(alreadySaved)
                .multiply(BigDecimal.valueOf(elapsed))
                .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP));
    }
}
