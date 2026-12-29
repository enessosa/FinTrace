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
            @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal spending,
            boolean onward) {
    }

    public record BalanceRequest(
            @NotNull @Digits(integer = 10, fraction = 2) BigDecimal main,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal reserves,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal savings,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal depot,
            @NotNull SalaryState salary) {
    }

    /** Kontostände. {@code salary} ist nur bei einer Bestandsaufnahme gesetzt, sonst sind sie hochgerechnet. */
    public record Balances(BigDecimal main, BigDecimal reserves, BigDecimal savings, BigDecimal depot,
            SalaryState salary) {
        static Balances of(MonthBalance b) {
            return new Balances(b.main, b.reserves, b.savings, b.depot, b.salary);
        }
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

    /** Stand einer Rückstellung in einem Monat: {@code needed} vor, {@code balance} nach einer Zahlung. */
    public record ReserveMonth(Long id, BigDecimal contribution, BigDecimal needed, BigDecimal balance) {
    }

    public record NamedAmount(String name, BigDecimal amount) {
    }

    /**
     * Prognose eines Monats.
     *
     * @param amountsOnce      Gehalt, Anlage usw. sind eine Ausnahme nur für diesen Monat
     * @param income           Gehalt für diesen Monat (kommt Ende des Vormonats)
     * @param extraIncome      einmalige Einnahmen des Monats
     * @param reserves         Überweisung aufs Rückstellungskonto; was dort schon liegt, ist abgezogen
     * @param reservesPlanned  Summe der Monatsraten ohne Blick auf den Kontostand
     * @param rest             Einnahmen − Anlage − Rückstellungen; ist das Gehalt schon verteilt, ohne Gehalt und Anlage
     * @param savings          Überweisung aufs Sparkonto (aus dem Rest)
     * @param mainNeeded       Abos + feste Ausgaben + Ausgaben des Monats
     * @param spending         zusätzlich zum freien Ausgeben eingeplant
     * @param mainTarget       muss auf Main sein: mainNeeded + spending
     * @param mainFromIncome   muss von den Einnahmen auf Main bleiben: Bedarf minus vorhandener Stand
     * @param incomeLeft       von den Einnahmen noch zu verteilen
     * @param mainOpen         noch nicht abgehakte Ausgaben des Monats
     * @param free             übrig auf Main am Monatsende: Stand + Rest − Sparen − Bedarf
     * @param reservesNeeded   muss diesen Monat auf dem Rückstellungskonto sein, vor Zahlungen
     * @param reservesBalance  Soll-Stand des Rückstellungskontos am Monatsende
     * @param reservesPayout   geht diesen Monat vom Rückstellungskonto ab
     * @param start            Kontostände zu Monatsbeginn, {@code null} ohne Bestandsaufnahme
     * @param end              erwartete Kontostände am Monatsende, {@code null} ohne Bestandsaufnahme
     */
    public record MonthPlan(
            YearMonth month,
            boolean amountsOnce,
            BigDecimal income,
            BigDecimal extraIncome,
            BigDecimal investment,
            BigDecimal reserves,
            BigDecimal reservesPlanned,
            BigDecimal rest,
            BigDecimal savings,
            BigDecimal mainNeeded,
            BigDecimal spending,
            BigDecimal mainTarget,
            BigDecimal mainFromIncome,
            BigDecimal incomeLeft,
            BigDecimal mainOpen,
            BigDecimal free,
            BigDecimal subscriptionsTotal,
            BigDecimal fixedTotal,
            BigDecimal entriesTotal,
            BigDecimal reservesNeeded,
            BigDecimal reservesBalance,
            BigDecimal reservesPayout,
            Balances start,
            Balances end,
            List<Charge> subscriptions,
            List<NamedAmount> fixedExpenses,
            List<EntryResponse> entries,
            List<ReserveMonth> reserveMonths) {
    }
}
