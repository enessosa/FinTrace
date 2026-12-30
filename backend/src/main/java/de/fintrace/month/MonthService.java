package de.fintrace.month;

import de.fintrace.account.Account;
import de.fintrace.account.AccountRule;
import de.fintrace.account.AccountSet;
import de.fintrace.budget.BudgetItem;
import de.fintrace.budget.BudgetItemType;
import de.fintrace.common.ApiException;
import de.fintrace.common.Money;
import de.fintrace.investment.InvestmentPlanService;
import de.fintrace.month.MonthDtos.AmountsRequest;
import de.fintrace.month.MonthDtos.BalanceRequest;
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
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.OptionalDouble;
import java.util.function.Function;

@ApplicationScoped
public class MonthService {

    /** So lange wird eine Bestandsaufnahme höchstens hochgerechnet. */
    static final int MAX_PROJECTION_MONTHS = 60;
    private static final ZoneId ZONE = ZoneId.of("Europe/Berlin");
    private static final BigDecimal ZERO = Money.of(BigDecimal.ZERO);

    private final InvestmentPlanService investments;

    public MonthService(InvestmentPlanService investments) {
        this.investments = investments;
    }

    // ---- Prognose ---------------------------------------------------------------------------

    /** Alles, was für jeden Monat gleich ist. */
    private record Inputs(AccountSet accounts, List<BudgetItem> budget, List<Subscription> subscriptions,
            List<Reserve> reserves, OptionalDouble marketRate) {
    }

    @Transactional
    public List<MonthPlan> plans(YearMonth from, int count) {
        Inputs inputs = new Inputs(AccountSet.load(), BudgetItem.listAll(Sort.by("name")), Subscription.listActive(),
                Reserve.listAll(), investments.monthlyRate());
        List<MonthPlan> result = new ArrayList<>();
        // Ab der letzten Bestandsaufnahme durchrechnen: Was am Monatsende übrig ist, ist der Anfang des nächsten.
        // Beginnt vor dem gefragten Monat, damit auch die Differenz zur vorigen Bestandsaufnahme bekannt ist.
        MonthBalance last = MonthBalance.find("month < ?1 and month >= ?2 order by month desc", from.atDay(1),
                from.minusMonths(MAX_PROJECTION_MONTHS).atDay(1)).firstResult();
        Projection previous = null;
        YearMonth end = from.plusMonths(count);
        for (YearMonth m = last == null ? from : YearMonth.from(last.month); m.isBefore(end); m = m.plusMonths(1)) {
            previous = project(m, previous, inputs);
            if (!m.isBefore(from)) {
                result.add(previous.plan());
            }
        }
        return result;
    }

    /**
     * @param end     Stände am Monatsende, {@code null} wenn der Anfang unbekannt ist
     * @param planned zum Ausgeben eingeplant: Ausgabenkonten und die Rückstellungen, die im Monat bezahlt werden
     */
    private record Projection(MonthPlan plan, Map<Long, BigDecimal> end, BigDecimal planned) {
        boolean sinceMeasured() {
            return plan.source() == StartSource.MEASURED || plan.source() == StartSource.MEASURED_DISTRIBUTED;
        }
    }

    /**
     * Im Vormonat ausgegeben: was nach dem Verteilen da war plus neues Gehalt minus was jetzt da ist. Ohne Konten,
     * deren Wert mit den Kursen schwankt. {@code null}, wenn seitdem ein Konto mit Guthaben dazugekommen ist: Dann ist
     * nicht bekannt, was darauf schon vorher lag.
     */
    private static BigDecimal spent(AccountSet accounts, MonthPlan before, Map<Long, BigDecimal> now,
            BigDecimal income, BigDecimal toMarket) {
        BigDecimal result = income.subtract(toMarket);
        for (Account a : accounts.all()) {
            if (a.marketValued) {
                continue;
            }
            BigDecimal amount = now.getOrDefault(a.id, ZERO);
            if (!before.target().containsKey(a.id) && amount.signum() != 0) {
                return null;
            }
            result = result.add(before.target().getOrDefault(a.id, ZERO)).subtract(amount);
        }
        return result;
    }

    private static Projection project(YearMonth month, Projection previous, Inputs in) {
        AccountSet accounts = in.accounts();
        // ---- Allgemeiner Plan aus dem Monatsbudget, außer es gibt für den Monat eine Ausnahme
        MonthAmounts once = MonthAmounts.find("month", month.atDay(1)).firstResult();
        BigDecimal income = once != null ? once.income
                : sum(in.budget(), i -> i.type == BudgetItemType.INCOME ? i.amount : ZERO);
        // Spar-Kategorien werden eingezahlt, alles andere wird ausgegeben.
        List<BudgetItem> expenses = in.budget().stream().filter(i -> i.type == BudgetItemType.EXPENSE).toList();
        List<BudgetItem> saving = expenses.stream().filter(MonthService::isSaving).toList();
        List<BudgetItem> consuming = expenses.stream().filter(i -> !isSaving(i)).toList();
        BigDecimal investment = once != null ? once.investment : sum(saving, i -> i.amount);
        BigDecimal spending = once != null ? once.spending : sum(consuming, i -> i.amount);
        Map<Long, BigDecimal> contributions = scaled(perAccount(accounts, AccountRule.CONTRIBUTION, saving,
                MonthService::accountOf, i -> i.amount), investment, accounts.first(AccountRule.CONTRIBUTION));
        Map<Long, BigDecimal> needs = scaled(perAccount(accounts, AccountRule.SPENDING, consuming,
                MonthService::accountOf, i -> i.amount), spending, accounts.first(AccountRule.SPENDING));
        Map<Long, BigDecimal> charges = perAccount(accounts, AccountRule.SPENDING, in.subscriptions(),
                s -> s.accountId, s -> sum(s.chargesIn(month), Charge::amount));
        charges.forEach((id, amount) -> needs.merge(id, amount, BigDecimal::add));

        // ---- Ausgangslage
        MonthBalance measured = MonthBalance.find("month", month.atDay(1)).firstResult();
        StartSource source;
        Map<Long, BigDecimal> known;
        if (measured != null) {
            source = measured.distributed ? StartSource.MEASURED_DISTRIBUTED : StartSource.MEASURED;
            known = measured.balances;
        } else if (previous != null && previous.end() != null) {
            source = StartSource.PROJECTED;
            known = previous.end();
        } else {
            source = StartSource.UNKNOWN;
            known = Map.of();
        }
        List<Account> relevant = accounts.all().stream().filter(a -> a.active || known.containsKey(a.id)).toList();
        Map<Long, BigDecimal> start = new LinkedHashMap<>();
        for (Account a : relevant) {
            // Ohne Bestandsaufnahme gilt ein fester Zielbetrag als schon da, sonst fehlte er jeden Monat neu.
            BigDecimal balance = source == StartSource.UNKNOWN && a.rule == AccountRule.TARGET_AMOUNT ? a.targetAmount
                    : known.getOrDefault(a.id, ZERO);
            start.put(a.id, measured == null && a == accounts.income() ? balance.add(income) : balance);
        }

        // ---- Rückstellungen: genau so viel, wie für alle Posten gebraucht wird
        YearMonth current = YearMonth.now(ZONE);
        List<ReserveMonth> reserveMonths = in.reserves().stream()
                .map(r -> new ReserveMonth(r.id, r.neededIn(month, current, measured != null)))
                .toList();
        Map<Long, BigDecimal> reserved = perAccount(accounts, AccountRule.RESERVES, in.reserves(), r -> r.accountId,
                r -> r.neededIn(month, current, measured != null));
        Map<Long, BigDecimal> reservedAtEnd = perAccount(accounts, AccountRule.RESERVES, in.reserves(),
                r -> r.accountId, r -> r.balanceAtEndOf(month, current));

        // ---- Verteilen: Jedes Konto bekommt, was seine Regel verlangt, eines den Rest
        // Ist das Gehalt schon verteilt, ist auch schon eingezahlt.
        boolean distributed = source == StartSource.MEASURED_DISTRIBUTED;
        Map<Long, BigDecimal> target = new LinkedHashMap<>();
        Map<Long, BigDecimal> end = new LinkedHashMap<>();
        for (Account a : relevant) {
            BigDecimal balance = start.get(a.id);
            if (!a.active) {
                // Geld von stillgelegten Konten wird neu verteilt, Wertpapiere bleiben liegen.
                target.put(a.id, a.marketValued ? balance : ZERO);
                if (a.marketValued) {
                    end.put(a.id, balance);
                }
                continue;
            }
            BigDecimal wanted = switch (a.rule) {
                case SPENDING -> needs.getOrDefault(a.id, ZERO);
                case RESERVES -> reserved.getOrDefault(a.id, ZERO);
                case CONTRIBUTION -> distributed ? balance : balance.add(contributions.getOrDefault(a.id, ZERO));
                case TARGET_AMOUNT -> a.targetAmount;
                case REMAINDER -> ZERO;
            };
            target.put(a.id, wanted);
            end.put(a.id, switch (a.rule) {
                // Am Monatsende ist alles ausgegeben, was für den Monat gedacht war.
                case SPENDING -> ZERO;
                case RESERVES -> reservedAtEnd.getOrDefault(a.id, ZERO);
                default -> wanted;
            });
        }
        BigDecimal rest = total(start).subtract(total(target));
        BigDecimal shortfall = rest.negate().max(ZERO);
        target.put(accounts.remainder().id, rest.max(ZERO));
        end.put(accounts.remainder().id, rest.max(ZERO));
        BigDecimal planned = ZERO;
        for (Account a : accounts.active()) {
            if (a.rule == AccountRule.SPENDING || a.rule == AccountRule.RESERVES) {
                planned = planned.add(target.get(a.id)).subtract(end.get(a.id));
            }
        }
        // Was fehlt, muss das nächste Gehalt ausgleichen.
        end.merge(accounts.income().id, shortfall.negate(), BigDecimal::add);

        // Der eingetragene Stand ist schon der echte Wert, danach wächst er mit der erwarteten Rendite.
        Map<Long, BigDecimal> expected = new LinkedHashMap<>();
        BigDecimal toMarket = ZERO;
        for (Account a : accounts.active()) {
            if (!a.marketValued) {
                continue;
            }
            BigDecimal contribution = contributions.getOrDefault(a.id, ZERO);
            toMarket = toMarket.add(contribution);
            if (in.marketRate().isPresent()) {
                BigDecimal before = source == StartSource.PROJECTED && previous.plan().expected().containsKey(a.id)
                        ? previous.plan().expected().get(a.id)
                                .multiply(BigDecimal.valueOf(1 + in.marketRate().getAsDouble()))
                        : start.get(a.id);
                expected.put(a.id, Money.of(distributed ? before : before.add(contribution)));
            }
        }

        // Bei verteiltem Gehalt ist die Anlage schon eingezahlt und fehlt deshalb auf den anderen Konten.
        BigDecimal spentBefore = measured == null || previous == null || !previous.sinceMeasured() ? null
                : spent(accounts, previous.plan(), start, income, distributed ? toMarket : ZERO);
        MonthPlan plan = new MonthPlan(month, once != null, income, investment, spending,
                previous == null ? null : previous.planned(), spentBefore, total(charges), source, start,
                target, expected, shortfall, reserveMonths);
        boolean unknown = source == StartSource.UNKNOWN;
        return new Projection(plan, unknown ? null : end, unknown ? null : planned);
    }

    /** Summe je Konto nach Zuordnung. Gibt es kein Konto mit der Regel, ist das Ergebnis leer. */
    private static <T> Map<Long, BigDecimal> perAccount(AccountSet accounts, AccountRule rule, List<T> values,
            Function<T, Long> assigned, Function<T, BigDecimal> amount) {
        Map<Long, BigDecimal> result = new HashMap<>();
        for (T value : values) {
            Account account = accounts.resolve(assigned.apply(value), rule);
            if (account != null) {
                result.merge(account.id, amount.apply(value), BigDecimal::add);
            }
        }
        return result;
    }

    private static Long accountOf(BudgetItem i) {
        return i.category == null ? null : i.category.accountId;
    }

    /**
     * Verteilt den Betrag im selben Verhältnis wie {@code planned}. Eine Ausnahme für einen Monat nennt nur die Summe.
     * Rundungsreste und Beträge ohne Verhältnis gehen auf {@code first}.
     */
    private static Map<Long, BigDecimal> scaled(Map<Long, BigDecimal> planned, BigDecimal amount, Account first) {
        Map<Long, BigDecimal> result = new HashMap<>();
        if (first == null) {
            return result;
        }
        BigDecimal sum = total(planned);
        BigDecimal rest = amount;
        for (Map.Entry<Long, BigDecimal> e : planned.entrySet()) {
            if (!e.getKey().equals(first.id) && sum.signum() != 0) {
                BigDecimal share = amount.multiply(e.getValue()).divide(sum, 2, RoundingMode.DOWN);
                result.put(e.getKey(), share);
                rest = rest.subtract(share);
            }
        }
        result.put(first.id, rest);
        return result;
    }

    private static BigDecimal total(Map<Long, BigDecimal> amounts) {
        return amounts.values().stream().reduce(ZERO, BigDecimal::add);
    }

    private static boolean isSaving(BudgetItem i) {
        return i.category != null && i.category.savings;
    }

    @Transactional
    public void saveAmounts(YearMonth month, AmountsRequest request) {
        MonthAmounts a = MonthAmounts.find("month", month.atDay(1)).firstResult();
        if (a == null) {
            a = new MonthAmounts();
        }
        a.month = month.atDay(1);
        a.income = Money.of(request.income());
        a.investment = Money.of(request.investment());
        a.spending = Money.of(request.spending());
        a.persist();
    }

    @Transactional
    public void deleteAmounts(YearMonth month) {
        if (MonthAmounts.delete("month", month.atDay(1)) == 0) {
            throw new ApiException(404, "Keine Ausnahme für " + month);
        }
    }

    // ---- Bestandsaufnahme -------------------------------------------------------------------

    @Transactional
    public void saveBalance(YearMonth month, BalanceRequest request) {
        checkBalances(request.balances());
        MonthBalance existing = MonthBalance.find("month", month.atDay(1)).firstResult();
        MonthBalance b = existing == null ? new MonthBalance() : existing;
        b.month = month.atDay(1);
        b.balances.clear();
        request.balances().forEach((id, amount) -> b.balances.put(id, Money.of(amount)));
        b.distributed = request.distributed();
        b.persist();
    }

    /** Jedes aktive Konto braucht einen Stand; ins Minus darf nur, wovon abgebucht wird (Dispo). */
    private static void checkBalances(Map<Long, BigDecimal> balances) {
        AccountSet accounts = AccountSet.load();
        for (Account a : accounts.active()) {
            if (!balances.containsKey(a.id)) {
                throw ApiException.badRequest("Es fehlt der Stand von „" + a.name + "“");
            }
        }
        balances.forEach((id, amount) -> {
            Account account = accounts.all().stream().filter(a -> a.id.equals(id)).findFirst()
                    .orElseThrow(() -> ApiException.badRequest("Konto " + id + " gibt es nicht"));
            if (amount.signum() < 0 && !account.directDebit) {
                throw ApiException.badRequest("„" + account.name + "“ kann nicht im Minus sein");
            }
        });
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
        if (AccountSet.load().first(AccountRule.RESERVES) == null) {
            throw ApiException.conflict("Leg in den Einstellungen zuerst ein Konto für Rückstellungen an");
        }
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
        r.accountId = AccountSet.checkAssignment(request.accountId(), AccountRule.RESERVES);
        r.name = request.name().trim();
        r.amount = Money.of(request.amount());
        r.monthly = monthly;
        r.debited = monthly && Boolean.TRUE.equals(request.debited());
        r.debitDay = r.debited ? request.debitDay() : null;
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
