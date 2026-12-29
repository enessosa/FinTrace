package de.fintrace.month;

import de.fintrace.budget.BudgetItem;
import de.fintrace.budget.BudgetItemType;
import de.fintrace.common.ApiException;
import de.fintrace.common.Money;
import de.fintrace.month.MonthDtos.AmountsRequest;
import de.fintrace.month.MonthDtos.BalanceRequest;
import de.fintrace.month.MonthDtos.Balances;
import de.fintrace.month.MonthDtos.MonthPlan;
import de.fintrace.month.MonthDtos.ReserveMonth;
import de.fintrace.month.MonthDtos.ReserveRequest;
import de.fintrace.month.MonthDtos.ReserveResponse;
import de.fintrace.month.MonthDtos.StartSource;
import de.fintrace.subscription.Subscription;
import de.fintrace.subscription.Subscription.Charge;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;

@ApplicationScoped
public class MonthService {

    /** Monatliche Anlage ins Depot, solange nichts anderes hinterlegt ist. */
    static final BigDecimal DEFAULT_INVESTMENT = new BigDecimal("500.00");
    /** So lange wird eine Bestandsaufnahme höchstens hochgerechnet. */
    static final int MAX_PROJECTION_MONTHS = 60;
    private static final ZoneId ZONE = ZoneId.of("Europe/Berlin");

    // ---- Prognose ---------------------------------------------------------------------------

    @Transactional
    public List<MonthPlan> plans(YearMonth from, int count) {
        List<BudgetItem> budget = BudgetItem.listAll(Sort.by("name"));
        List<Subscription> subscriptions = Subscription.listActive();
        List<Reserve> reserves = Reserve.listAll();
        List<MonthPlan> result = new ArrayList<>();
        // Ab der letzten Bestandsaufnahme durchrechnen: Was am Monatsende übrig ist, ist der Anfang des nächsten.
        // Beginnt vor dem gefragten Monat, damit auch die Differenz zur vorigen Bestandsaufnahme bekannt ist.
        MonthBalance last = MonthBalance.find("month < ?1 and month >= ?2 order by month desc", from.atDay(1),
                from.minusMonths(MAX_PROJECTION_MONTHS).atDay(1)).firstResult();
        Projection previous = null;
        YearMonth end = from.plusMonths(count);
        for (YearMonth m = last == null ? from : YearMonth.from(last.month); m.isBefore(end); m = m.plusMonths(1)) {
            previous = project(m, previous, budget, subscriptions, reserves);
            if (!m.isBefore(from)) {
                result.add(previous.plan());
            }
        }
        return result;
    }

    /** @param end Stände am Monatsende, {@code null} wenn der Anfang unbekannt ist */
    private record Projection(MonthPlan plan, Balances end) {
        boolean sinceMeasured() {
            return plan.source() == StartSource.MEASURED || plan.source() == StartSource.MEASURED_DISTRIBUTED;
        }
    }

    /**
     * Im Vormonat ausgegeben: was nach dem Verteilen da war plus neues Gehalt minus was jetzt da ist. Ohne Depot, weil
     * dessen Wert mit den Kursen schwankt.
     */
    private static BigDecimal spent(Balances before, Balances now, BigDecimal income, BigDecimal toDepot) {
        return withoutDepot(before).add(income).subtract(toDepot).subtract(withoutDepot(now));
    }

    private static BigDecimal withoutDepot(Balances b) {
        return b.main().add(b.reserves()).add(b.savings());
    }

    private static Projection project(YearMonth month, Projection previous, List<BudgetItem> budget,
            List<Subscription> subscriptions, List<Reserve> reserves) {
        BigDecimal zero = Money.of(BigDecimal.ZERO);
        Balances previousEnd = previous == null ? null : previous.end();
        MonthAmounts amounts = amountsFor(month);
        BigDecimal income = amounts != null ? amounts.income
                : sum(budget.stream().filter(i -> i.type == BudgetItemType.INCOME).toList(), i -> i.amount);
        BigDecimal investment = amounts != null ? amounts.investment : DEFAULT_INVESTMENT;
        BigDecimal spending = amounts != null ? amounts.spending : zero;

        // ---- Bedarf auf Main: Abos, feste Ausgaben und Geld zum Ausgeben
        // Spar-Kategorien fehlen absichtlich: Depot und Sparkonto stehen schon im Plan.
        BigDecimal fixed = sum(budget.stream()
                .filter(i -> i.type == BudgetItemType.EXPENSE && (i.category == null || !i.category.savings))
                .toList(), i -> i.amount);
        BigDecimal charges = sum(subscriptions.stream().flatMap(s -> s.chargesIn(month).stream()).toList(),
                Charge::amount);
        BigDecimal mainTarget = charges.add(fixed).add(spending);

        // ---- Rückstellungen
        YearMonth current = YearMonth.now(ZONE);
        List<ReserveMonth> reserveMonths = reserves.stream()
                .map(r -> new ReserveMonth(r.id, r.contributionIn(month)))
                .toList();
        BigDecimal reservesPlanned = sum(reserveMonths, ReserveMonth::contribution);
        List<Reserve> fixedReserves = reserves.stream().filter(r -> r.monthly).toList();
        List<Reserve> dueReserves = reserves.stream().filter(r -> !r.monthly).toList();
        BigDecimal dueNeeded = sum(dueReserves, r -> r.neededIn(month, current));
        BigDecimal payout = dueNeeded.subtract(sum(dueReserves, r -> r.balanceAtEndOf(month, current)));

        // ---- Ausgangslage
        MonthBalance measured = MonthBalance.find("month", month.atDay(1)).firstResult();
        StartSource source;
        Balances start;
        if (measured != null) {
            source = measured.distributed ? StartSource.MEASURED_DISTRIBUTED : StartSource.MEASURED;
            start = new Balances(measured.main, measured.reserves, measured.savings, measured.depot);
        } else if (previousEnd != null) {
            source = StartSource.PROJECTED;
            start = new Balances(previousEnd.main().add(income), previousEnd.reserves(), previousEnd.savings(),
                    previousEnd.depot());
        } else {
            source = StartSource.UNKNOWN;
            start = new Balances(income, zero, zero, zero);
        }

        // ---- Verteilen: erst Rückstellungen, Depot und Main, der Rest geht aufs Sparkonto
        // Ist das Gehalt schon verteilt, sind Anlage und feste Rücklagen erledigt und nur Lücken werden gefüllt.
        boolean distributed = source == StartSource.MEASURED_DISTRIBUTED;
        BigDecimal toFixed = distributed ? zero : sum(fixedReserves, r -> r.contributionIn(month));
        // Was feste Rücklagen angesammelt haben, zählt nicht für Posten mit Fälligkeit.
        YearMonth accumulated = distributed ? month : month.minusMonths(1);
        BigDecimal availableForDue = start.reserves()
                .subtract(sum(fixedReserves, r -> r.accumulatedUntil(accumulated))).max(zero);
        BigDecimal toReserves = toFixed.add(dueNeeded.subtract(availableForDue).max(zero));
        BigDecimal toDepot = distributed ? zero : investment;
        BigDecimal savings = start.savings().add(start.main()).subtract(mainTarget).subtract(toReserves)
                .subtract(toDepot);
        BigDecimal shortfall = savings.negate().max(zero);
        Balances target = new Balances(mainTarget, start.reserves().add(toReserves), savings.max(zero),
                start.depot().add(toDepot));

        // Bei verteiltem Gehalt ist die Anlage schon im Depot und fehlt deshalb auf den anderen Konten.
        BigDecimal toDepotBefore = distributed ? investment : zero;
        MonthPlan plan = new MonthPlan(month, amounts != null && !amounts.onward, income, investment,
                spending, reservesPlanned, previous == null ? null : previous.plan().target().main(),
                measured == null || previous == null || !previous.sinceMeasured() ? null
                        : spent(previous.plan().target(), start, income, toDepotBefore), charges, fixed, source, start, target,
                shortfall, reserveMonths);
        // Am Monatsende ist alles ausgegeben, was für den Monat auf Main lag.
        Balances end = source == StartSource.UNKNOWN ? null
                : new Balances(shortfall.negate(), target.reserves().subtract(payout), target.savings(),
                        target.depot());
        return new Projection(plan, end);
    }

    /** Ausnahme für genau diesen Monat, sonst der letzte ab einem früheren Monat gültige Stand. */
    private static MonthAmounts amountsFor(YearMonth month) {
        LocalDate day = month.atDay(1);
        MonthAmounts once = MonthAmounts.find("month = ?1 and onward = false", day).firstResult();
        return once != null ? once
                : MonthAmounts.find("month <= ?1 and onward = true order by month desc", day).firstResult();
    }

    @Transactional
    public void saveAmounts(YearMonth month, AmountsRequest request) {
        LocalDate day = month.atDay(1);
        if (request.onward()) {
            // sonst würde eine alte Ausnahme den neuen Stand in diesem Monat verdecken
            MonthAmounts.delete("month = ?1 and onward = false", day);
        }
        MonthAmounts a = MonthAmounts.find("month = ?1 and onward = ?2", day, request.onward()).firstResult();
        if (a == null) {
            a = new MonthAmounts();
        }
        a.month = day;
        a.onward = request.onward();
        a.income = Money.of(request.income());
        a.investment = Money.of(request.investment());
        a.spending = Money.of(request.spending());
        a.persist();
    }

    // ---- Bestandsaufnahme -------------------------------------------------------------------

    @Transactional
    public void saveBalance(YearMonth month, BalanceRequest request) {
        MonthBalance b = MonthBalance.find("month", month.atDay(1)).firstResult();
        if (b == null) {
            b = new MonthBalance();
        }
        b.month = month.atDay(1);
        b.main = Money.of(request.main());
        b.reserves = Money.of(request.reserves());
        b.savings = Money.of(request.savings());
        b.depot = Money.of(request.depot());
        b.distributed = request.distributed();
        b.persist();
    }

    @Transactional
    public void deleteBalance(YearMonth month) {
        if (MonthBalance.delete("month", month.atDay(1)) == 0) {
            throw new ApiException(404, "Keine Bestandsaufnahme für " + month);
        }
    }

    // ---- Rückstellungen ---------------------------------------------------------------------

    public List<ReserveResponse> reserves() {
        return Reserve.<Reserve>listAll(Sort.by("dueMonth").and("name")).stream().map(ReserveResponse::of).toList();
    }

    @Transactional
    public ReserveResponse createReserve(ReserveRequest request) {
        Reserve r = new Reserve();
        apply(r, request);
        r.persist();
        return ReserveResponse.of(r);
    }

    @Transactional
    public ReserveResponse updateReserve(long id, ReserveRequest request) {
        Reserve r = Reserve.findById(id);
        if (r == null) {
            throw ApiException.notFound("Rückstellung", id);
        }
        apply(r, request);
        return ReserveResponse.of(r);
    }

    @Transactional
    public void deleteReserve(long id) {
        if (!Reserve.deleteById(id)) {
            throw ApiException.notFound("Rückstellung", id);
        }
    }

    // ---- intern -----------------------------------------------------------------------------

    private static void apply(Reserve r, ReserveRequest request) {
        boolean monthly = Boolean.TRUE.equals(request.monthly());
        if (!monthly && request.dueMonth() == null && request.dueDate() == null) {
            throw ApiException.badRequest("Es fehlt, wann der Posten fällig ist");
        }
        LocalDate due = monthly ? null : firstDay(request.dueDate(), request.dueMonth());
        LocalDate start = request.startMonth().atDay(1);
        if (due != null && due.isBefore(start)) {
            throw ApiException.badRequest("Die Fälligkeit liegt vor dem ersten Sparmonat");
        }
        if (!monthly && request.alreadySaved().compareTo(request.amount()) > 0) {
            throw ApiException.badRequest("Schon zurückgelegt ist mehr als der Betrag");
        }
        r.name = request.name().trim();
        r.amount = Money.of(request.amount());
        r.monthly = monthly;
        r.alreadySaved = Money.of(monthly ? BigDecimal.ZERO : request.alreadySaved());
        r.startMonth = start;
        r.dueMonth = due;
        r.dueDate = monthly ? null : request.dueDate();
        r.paidOn = monthly ? null : request.paidOn();
    }

    private static LocalDate firstDay(LocalDate date, YearMonth month) {
        return date != null ? date.withDayOfMonth(1) : month.atDay(1);
    }

    private static <T> BigDecimal sum(List<T> values, Function<T, BigDecimal> amount) {
        return Money.of(values.stream().map(amount).reduce(BigDecimal.ZERO, BigDecimal::add));
    }
}
