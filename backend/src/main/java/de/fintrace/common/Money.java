package de.fintrace.common;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Hilfsfunktionen für Geldbeträge (immer 2 Nachkommastellen, kaufmännisch gerundet). */
public final class Money {

    private Money() {
    }

    public static BigDecimal of(BigDecimal value) {
        return value == null ? BigDecimal.ZERO.setScale(2) : value.setScale(2, RoundingMode.HALF_UP);
    }

    public static double cents(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    /** Anteil {@code part / total} in Prozent mit einer Nachkommastelle, 0 wenn total 0 ist. */
    public static double percent(BigDecimal part, BigDecimal total) {
        if (total == null || total.signum() == 0) {
            return 0.0;
        }
        return part.multiply(BigDecimal.valueOf(100))
                .divide(total, 1, RoundingMode.HALF_UP)
                .doubleValue();
    }
}
