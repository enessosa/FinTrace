package de.fintrace.month;

import de.fintrace.budget.BudgetItem;
import de.fintrace.budget.BudgetItemType;
import de.fintrace.common.ApiException;
import de.fintrace.common.Money;
import de.fintrace.month.MonthDtos.AmountsRequest;
import de.fintrace.month.MonthDtos.EntryRequest;
import de.fintrace.month.MonthDtos.EntryResponse;
import de.fintrace.month.MonthDtos.MonthPlan;
import de.fintrace.month.MonthDtos.NamedAmount;
import de.fintrace.month.MonthDtos.ReserveMonth;
import de.fintrace.month.MonthDtos.ReserveRequest;
import de.fintrace.month.MonthDtos.ReserveResponse;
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
import java.util.Comparator;
import java.util.List;
import java.util.function.Function;

@ApplicationScoped
public class MonthService {

    /** Monatliche Anlage ins Depot, solange nichts anderes hinterlegt ist. */
    static final BigDecimal DEFAULT_INVESTMENT = new BigDecimal("500.00");
    private static final ZoneId ZONE = ZoneId.of("Europe/Berlin");

    // ---- Prognose ---------------------------------------------------------------------------

    @Transactional
    public List<MonthPlan> plans(YearMonth from, int count) {
        List<BudgetItem> budget = BudgetItem.listAll(Sort.by("name"));
        List<Subscription> subscriptions = Subscription.listActive();
        List<Reserve> reserves = Reserve.listAll();
        List<MonthPlan> result = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            result.add(plan(from.plusMonths(i), budget, subscriptions, reserves));
        }
        return result;
    }

    private static MonthPlan plan(YearMonth month, List<BudgetItem> budget, List<Subscription> subscriptions,
            List<Reserve> reserves) {
        MonthAmounts amounts = amountsFor(month);
        BigDecimal income = amounts != null ? amounts.income
                : sum(budget.stream().filter(i -> i.type == BudgetItemType.INCOME).toList(), i -> i.amount);
        BigDecimal investment = amounts != null ? amounts.investment : DEFAULT_INVESTMENT;
        BigDecimal savings = amounts != null ? amounts.savings : Money.of(BigDecimal.ZERO);

        List<MonthEntry> entries = MonthEntry.list("month = ?1 order by dueDate nulls last, name", month.atDay(1));
        List<MonthEntry> expenses = entries.stream().filter(e -> e.type == BudgetItemType.EXPENSE).toList();
        BigDecimal extraIncome = sum(
                entries.stream().filter(e -> e.type == BudgetItemType.INCOME).toList(), e -> e.amount);

        // Spar-Kategorien fehlen hier absichtlich: Anlage und Sparen stehen schon in der Monatsrechnung.
        List<NamedAmount> fixed = budget.stream()
                .filter(i -> i.type == BudgetItemType.EXPENSE && (i.category == null || !i.category.savings))
                .map(i -> new NamedAmount(i.name, i.amount))
                .toList();
        List<Charge> charges = subscriptions.stream()
                .flatMap(s -> s.chargesIn(month).stream())
                .sorted(Comparator.comparing(Charge::date, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(Charge::name))
                .toList();

        YearMonth current = YearMonth.now(ZONE);
        List<ReserveMonth> reserveMonths = reserves.stream()
                .map(r -> new ReserveMonth(r.id, r.contributionIn(month), r.balanceAtEndOf(month, current)))
                .toList();
        BigDecimal reserveTotal = sum(reserveMonths, ReserveMonth::contribution);
        BigDecimal payout = sum(reserves.stream().filter(r -> r.payoutMonth().equals(month)).toList(),
                r -> r.amount);

        BigDecimal subscriptionsTotal = sum(charges, Charge::amount);
        BigDecimal fixedTotal = sum(fixed, NamedAmount::amount);
        BigDecimal entriesTotal = sum(expenses, e -> e.amount);
        BigDecimal rest = income.add(extraIncome).subtract(investment).subtract(reserveTotal);
        BigDecimal mainStays = rest.subtract(savings);
        BigDecimal mainNeeded = subscriptionsTotal.add(fixedTotal).add(entriesTotal);
        BigDecimal open = sum(expenses.stream().filter(e -> !e.done).toList(), e -> e.amount);

        return new MonthPlan(month, income, extraIncome, investment, reserveTotal, rest, savings, mainStays,
                mainNeeded, open, mainStays.subtract(mainNeeded), subscriptionsTotal, fixedTotal, entriesTotal,
                sum(reserveMonths, ReserveMonth::balance), payout, charges, fixed,
                entries.stream().map(EntryResponse::of).toList(), reserveMonths);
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
        a.savings = Money.of(request.savings());
        a.persist();
    }

    // ---- Einzelne Posten --------------------------------------------------------------------

    @Transactional
    public EntryResponse createEntry(EntryRequest request) {
        MonthEntry e = new MonthEntry();
        apply(e, request);
        e.persist();
        return EntryResponse.of(e);
    }

    @Transactional
    public EntryResponse updateEntry(long id, EntryRequest request) {
        MonthEntry e = MonthEntry.findById(id);
        if (e == null) {
            throw ApiException.notFound("Posten", id);
        }
        apply(e, request);
        return EntryResponse.of(e);
    }

    @Transactional
    public void deleteEntry(long id) {
        if (!MonthEntry.deleteById(id)) {
            throw ApiException.notFound("Posten", id);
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

    private static void apply(MonthEntry e, EntryRequest r) {
        e.name = r.name().trim();
        e.amount = Money.of(r.amount());
        e.type = r.type();
        e.month = firstDay(r.dueDate(), r.month());
        e.dueDate = r.dueDate();
        e.done = Boolean.TRUE.equals(r.done());
    }

    private static void apply(Reserve r, ReserveRequest request) {
        LocalDate due = firstDay(request.dueDate(), request.dueMonth());
        LocalDate start = request.startMonth().atDay(1);
        if (due.isBefore(start)) {
            throw ApiException.badRequest("Die Fälligkeit liegt vor dem ersten Sparmonat");
        }
        if (request.alreadySaved().compareTo(request.amount()) > 0) {
            throw ApiException.badRequest("Schon zurückgelegt ist mehr als der Betrag");
        }
        r.name = request.name().trim();
        r.amount = Money.of(request.amount());
        r.alreadySaved = Money.of(request.alreadySaved());
        r.startMonth = start;
        r.dueMonth = due;
        r.dueDate = request.dueDate();
        r.paidOn = request.paidOn();
    }

    private static LocalDate firstDay(LocalDate date, YearMonth month) {
        return date != null ? date.withDayOfMonth(1) : month.atDay(1);
    }

    private static <T> BigDecimal sum(List<T> values, Function<T, BigDecimal> amount) {
        return Money.of(values.stream().map(amount).reduce(BigDecimal.ZERO, BigDecimal::add));
    }
}
