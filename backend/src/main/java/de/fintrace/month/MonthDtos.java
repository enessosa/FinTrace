package de.fintrace.month;

import de.fintrace.budget.BudgetItemType;
import de.fintrace.subscription.Subscription.Charge;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

public final class MonthDtos {

    private MonthDtos() {
    }

    public record AmountsRequest(
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal income,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal investment,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal savings,
            boolean onward) {
    }

    /** Ist {@code dueDate} gesetzt, bestimmt es den Monat. */
    public record EntryRequest(
            @NotBlank @Size(max = 120) String name,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal amount,
            @NotNull BudgetItemType type,
            @NotNull YearMonth month,
            LocalDate dueDate,
            Boolean done) {
    }

    public record EntryResponse(Long id, String name, BigDecimal amount, BudgetItemType type, YearMonth month,
            LocalDate dueDate, boolean done) {
        static EntryResponse of(MonthEntry e) {
            return new EntryResponse(e.id, e.name, e.amount, e.type, YearMonth.from(e.month), e.dueDate, e.done);
        }
    }

    /** Ist {@code dueDate} gesetzt, bestimmt es den Fälligkeitsmonat. */
    public record ReserveRequest(
            @NotBlank @Size(max = 120) String name,
            @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal amount,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal alreadySaved,
            @NotNull YearMonth startMonth,
            @NotNull YearMonth dueMonth,
            LocalDate dueDate,
            LocalDate paidOn) {
    }

    public record ReserveResponse(Long id, String name, BigDecimal amount, BigDecimal alreadySaved,
            YearMonth startMonth, YearMonth dueMonth, LocalDate dueDate, LocalDate paidOn) {
        static ReserveResponse of(Reserve r) {
            return new ReserveResponse(r.id, r.name, r.amount, r.alreadySaved, r.start(), r.due(), r.dueDate,
                    r.paidOn);
        }
    }

    /** Stand einer Rückstellung in einem Monat. */
    public record ReserveMonth(Long id, BigDecimal contribution, BigDecimal balance) {
    }

    public record NamedAmount(String name, BigDecimal amount) {
    }

    /**
     * Prognose eines Monats.
     *
     * @param income           regelmäßiges Gehalt
     * @param extraIncome      einmalige Einnahmen des Monats
     * @param reserves         Überweisung aufs Rückstellungskonto
     * @param rest             Einnahmen − Anlage − Rückstellungen
     * @param savings          Überweisung aufs Sparkonto (aus dem Rest)
     * @param mainStays        bleibt auf Main: Rest − Sparen
     * @param mainNeeded       Abos + feste Ausgaben + Ausgaben des Monats
     * @param mainOpen         noch nicht abgehakte Ausgaben des Monats
     * @param free             frei zum Ausgeben: mainStays − mainNeeded
     * @param reservesBalance  Soll-Stand des Rückstellungskontos am Monatsende
     * @param reservesPayout   geht diesen Monat vom Rückstellungskonto ab
     */
    public record MonthPlan(
            YearMonth month,
            BigDecimal income,
            BigDecimal extraIncome,
            BigDecimal investment,
            BigDecimal reserves,
            BigDecimal rest,
            BigDecimal savings,
            BigDecimal mainStays,
            BigDecimal mainNeeded,
            BigDecimal mainOpen,
            BigDecimal free,
            BigDecimal subscriptionsTotal,
            BigDecimal fixedTotal,
            BigDecimal entriesTotal,
            BigDecimal reservesBalance,
            BigDecimal reservesPayout,
            List<Charge> subscriptions,
            List<NamedAmount> fixedExpenses,
            List<EntryResponse> entries,
            List<ReserveMonth> reserveMonths) {
    }
}
