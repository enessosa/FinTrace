package de.fintrace.subscription;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

/** Abrechnungszyklus eines Abos und wie oft pro Jahr gezahlt wird. */
public enum BillingCycle {
    WEEKLY(52),
    MONTHLY(12),
    QUARTERLY(4),
    SEMI_ANNUAL(2),
    YEARLY(1);

    private final int paymentsPerYear;

    BillingCycle(int paymentsPerYear) {
        this.paymentsPerYear = paymentsPerYear;
    }

    public int paymentsPerYear() {
        return paymentsPerYear;
    }

    /** Datum der n-ten Zahlung nach der ersten. */
    public LocalDate paymentDate(LocalDate first, int n) {
        return this == WEEKLY ? first.plusWeeks(n) : first.plusMonths((long) n * (12 / paymentsPerYear));
    }

    public BigDecimal yearly(BigDecimal amount) {
        return amount.multiply(BigDecimal.valueOf(paymentsPerYear)).setScale(2, RoundingMode.HALF_UP);
    }

    public BigDecimal monthly(BigDecimal amount) {
        return perMonth(amount.multiply(BigDecimal.valueOf(paymentsPerYear)));
    }

    /** Jahresbetrag pro Monat. Summen erst bilden und dann hier runden, sonst addieren sich Rundungsfehler. */
    public static BigDecimal perMonth(BigDecimal yearly) {
        return yearly.divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP);
    }
}
