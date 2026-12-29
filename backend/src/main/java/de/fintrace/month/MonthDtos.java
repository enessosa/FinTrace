package de.fintrace.month;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;

public final class MonthDtos {

    private MonthDtos() {
    }

    public record AmountsRequest(
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal income,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal investment,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal spending) {
    }

    public record BalanceRequest(
            @NotNull @Digits(integer = 10, fraction = 2) BigDecimal main,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal reserves,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal savings,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal depot,
            boolean distributed) {
    }

    public record Balances(BigDecimal main, BigDecimal reserves, BigDecimal savings, BigDecimal depot) {
    }

    /**
     * {@code monthly}: {@code amount} geht jeden Monat aufs Konto, ohne Fälligkeit. Sonst ist {@code dueMonth} oder
     * {@code dueDate} Pflicht; {@code dueDate} bestimmt den Fälligkeitsmonat.
     */
    public record ReserveRequest(
            @NotBlank @Size(max = 120) String name,
            @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal amount,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal alreadySaved,
            @NotNull YearMonth startMonth,
            Boolean monthly,
            Boolean debited,
            @Min(1) @Max(31) Integer debitDay,
            YearMonth dueMonth,
            LocalDate dueDate,
            LocalDate paidOn) {
    }

    /** {@code nextDebit}: nächster Tag, an dem das Geld auf Main gebraucht wird, {@code null} wenn unbekannt oder bezahlt. */
    public record ReserveResponse(Long id, String name, BigDecimal amount, BigDecimal alreadySaved,
            YearMonth startMonth, boolean monthly, boolean debited, Integer debitDay, YearMonth dueMonth,
            LocalDate dueDate, LocalDate paidOn, LocalDate nextDebit) {
        static ReserveResponse of(Reserve r) {
            return new ReserveResponse(r.id, r.name, r.amount, r.alreadySaved, r.start(), r.monthly, r.debited, r.debitDay,
                    r.monthly ? null : r.due(), r.dueDate,
                    r.paidOn, r.nextDebit(LocalDate.now(ZoneId.of("Europe/Berlin"))));
        }
    }

    /** Was für eine Rückstellung am Monatsanfang auf dem Konto sein muss. */
    public record ReserveMonth(Long id, BigDecimal needed) {
    }

    public enum StartSource {
        /** Keine Bestandsaufnahme: gerechnet wird nur mit dem Gehalt. */
        UNKNOWN,
        /** Aus einer früheren Bestandsaufnahme hochgerechnet. */
        PROJECTED,
        MEASURED,
        /** Bestandsaufnahme nach dem Verteilen des Gehalts. */
        MEASURED_DISTRIBUTED
    }

    /**
     * Plan für einen Monat. Das Gehalt kommt am Ende des Vormonats und wird dann von Main aus verteilt.
     *
     * @param amountsOnce     Gehalt, Anlage und Ausgaben sind eine Ausnahme nur für diesen Monat, sonst aus dem Monatsbudget
     * @param plannedBefore   im Vormonat zum Ausgeben eingeplant: Main und fällige Rückstellungen
     * @param spentBefore     im Vormonat tatsächlich ausgegeben: Differenz der Bestandsaufnahmen, {@code null}
     *                        wenn eine von beiden fehlt
     * @param start           Stände mit Gehalt, vor dem Verteilen
     * @param target          Stände, die am Monatsanfang da sein sollen. Ist {@code source} UNKNOWN, sind es bei
     *                        Sparkonto und Depot nur die Beträge, die dazukommen.
     * @param depotValue      Depot mit der erwarteten Rendite des neuesten Sparplans, {@code null} ohne Sparplan.
     *                        {@code target.depot} enthält nur die Einzahlungen seit der Bestandsaufnahme.
     * @param shortfall       so viel fehlt insgesamt, auch wenn das Sparkonto aufgebraucht wird
     */
    public record MonthPlan(
            YearMonth month,
            boolean amountsOnce,
            BigDecimal income,
            BigDecimal investment,
            BigDecimal spending,
            BigDecimal plannedBefore,
            BigDecimal spentBefore,
            BigDecimal subscriptionsTotal,
            StartSource source,
            Balances start,
            Balances target,
            BigDecimal depotValue,
            BigDecimal shortfall,
            List<ReserveMonth> reserveMonths) {
    }
}
