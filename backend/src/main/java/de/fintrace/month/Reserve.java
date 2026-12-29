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
 * einschließlich Fälligkeitsmonat verteilt wird, oder eine feste Rücklage, die jeden Monat um denselben Betrag wächst.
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

    /** Betrag, der in diesem Monat aufs Rückstellungskonto geht. */
    public BigDecimal contributionIn(YearMonth month) {
        if (monthly) {
            return Money.of(month.isBefore(start()) ? BigDecimal.ZERO : amount);
        }
        if (month.isBefore(start()) || month.isAfter(due()) || isPaidBefore(month)) {
            return Money.of(BigDecimal.ZERO);
        }
        return savedUntil(month).subtract(savedUntil(month.minusMonths(1)));
    }

    /** Was eine feste Rücklage bis einschließlich dieses Monats angesammelt hat. */
    public BigDecimal accumulatedUntil(YearMonth month) {
        long months = Math.max(0, ChronoUnit.MONTHS.between(start(), month) + 1);
        return Money.of(monthly ? amount.multiply(BigDecimal.valueOf(months)) : BigDecimal.ZERO);
    }

    /**
     * Betrag, der am Monatsende noch für einen Posten mit Fälligkeit auf dem Konto liegen muss. Geplant wird mit Zahlung im
     * Fälligkeitsmonat; ist der schon vorbei und nichts bezahlt, bleibt das Geld gebunden.
     */
    public BigDecimal balanceAtEndOf(YearMonth month, YearMonth current) {
        boolean gone = paidOn != null
                ? !YearMonth.from(paidOn).isAfter(month)
                : !due().isAfter(month) && !due().isBefore(current);
        return month.isBefore(start()) || gone ? Money.of(BigDecimal.ZERO) : savedUntil(month);
    }

    /** Betrag, der für einen Posten mit Fälligkeit im Monat da sein muss, bevor er bezahlt wird. */
    public BigDecimal neededIn(YearMonth month, YearMonth current) {
        return payoutMonth().equals(month) && !month.isBefore(start())
                ? savedUntil(month)
                : balanceAtEndOf(month, current);
    }

    /** Monat, in dem das Geld vom Rückstellungskonto abgeht. */
    public YearMonth payoutMonth() {
        return paidOn != null ? YearMonth.from(paidOn) : due();
    }

    boolean isPaidBefore(YearMonth month) {
        return paidOn != null && YearMonth.from(paidOn).isBefore(month);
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
