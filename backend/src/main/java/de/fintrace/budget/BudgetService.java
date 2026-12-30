package de.fintrace.budget;

import de.fintrace.budget.BudgetDtos.CategoryRequest;
import de.fintrace.budget.BudgetDtos.CategoryResponse;
import de.fintrace.budget.BudgetDtos.CategoryTotal;
import de.fintrace.budget.BudgetDtos.ItemRequest;
import de.fintrace.budget.BudgetDtos.ItemResponse;
import de.fintrace.budget.BudgetDtos.Summary;
import de.fintrace.account.AccountRule;
import de.fintrace.account.AccountSet;
import de.fintrace.common.ApiException;
import de.fintrace.common.Money;
import de.fintrace.month.Reserve;
import de.fintrace.subscription.SubscriptionService;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class BudgetService {

    static final String SUBSCRIPTIONS_CATEGORY = "Abos";
    static final String SUBSCRIPTIONS_COLOR = "#ec4647";
    static final String RESERVES_CATEGORY = "Rückstellungen";
    static final String RESERVES_COLOR = "#8a2f6b";
    static final String UNCATEGORIZED = "Ohne Kategorie";
    static final String UNCATEGORIZED_COLOR = "#8c959f";

    private final SubscriptionService subscriptions;

    public BudgetService(SubscriptionService subscriptions) {
        this.subscriptions = subscriptions;
    }

    // ---- Kategorien -------------------------------------------------------------------------

    public List<CategoryResponse> categories() {
        return BudgetCategory.listOrdered().stream().map(CategoryResponse::of).toList();
    }

    @Transactional
    public CategoryResponse createCategory(CategoryRequest request) {
        ensureUniqueName(request.name(), null);
        BudgetCategory c = new BudgetCategory();
        apply(c, request);
        c.persist();
        return CategoryResponse.of(c);
    }

    @Transactional
    public CategoryResponse updateCategory(long id, CategoryRequest request) {
        BudgetCategory c = findCategory(id);
        ensureUniqueName(request.name(), id);
        apply(c, request);
        return CategoryResponse.of(c);
    }

    @Transactional
    public void deleteCategory(long id) {
        BudgetCategory c = findCategory(id);
        if (BudgetItem.count("category", c) > 0) {
            throw ApiException.conflict("Kategorie „" + c.name + "“ hat noch Posten");
        }
        c.delete();
    }

    // ---- Posten -----------------------------------------------------------------------------

    public List<ItemResponse> items() {
        return BudgetItem.<BudgetItem>listAll(Sort.by("type").and("name")).stream().map(ItemResponse::of).toList();
    }

    @Transactional
    public ItemResponse createItem(ItemRequest request) {
        BudgetItem i = new BudgetItem();
        apply(i, request);
        i.persist();
        return ItemResponse.of(i);
    }

    @Transactional
    public ItemResponse updateItem(long id, ItemRequest request) {
        BudgetItem i = BudgetItem.findById(id);
        if (i == null) {
            throw ApiException.notFound("Posten", id);
        }
        apply(i, request);
        return ItemResponse.of(i);
    }

    @Transactional
    public void deleteItem(long id) {
        if (!BudgetItem.deleteById(id)) {
            throw ApiException.notFound("Posten", id);
        }
    }

    // ---- Zusammenfassung --------------------------------------------------------------------

    /** Allgemeiner Plan für jeden Monat: Von den Rückstellungen zählen nur die festen, nicht die mit Fälligkeit. */
    @Transactional
    public Summary summary() {
        List<BudgetItem> items = BudgetItem.listAll();
        BigDecimal income = BigDecimal.ZERO.setScale(2);
        BigDecimal savings = BigDecimal.ZERO.setScale(2);

        // alle Kategorien in fester Reihenfolge, auch leere (damit die Legende stabil bleibt)
        Map<Long, BigDecimal> perCategory = new LinkedHashMap<>();
        List<BudgetCategory> categories = BudgetCategory.listOrdered();
        categories.forEach(c -> perCategory.put(c.id, BigDecimal.ZERO.setScale(2)));
        BigDecimal uncategorized = BigDecimal.ZERO.setScale(2);

        for (BudgetItem i : items) {
            if (i.type == BudgetItemType.INCOME) {
                income = income.add(i.amount);
            } else if (i.category == null) {
                uncategorized = uncategorized.add(i.amount);
            } else {
                perCategory.merge(i.category.id, i.amount, BigDecimal::add);
                if (i.category.savings) {
                    savings = savings.add(i.amount);
                }
            }
        }

        BigDecimal subs = subscriptions.monthlyTotal();
        BigDecimal reserves = Reserve.monthlyTotal();
        BigDecimal expenses = perCategory.values().stream().reduce(uncategorized.add(subs).add(reserves), BigDecimal::add);

        List<CategoryTotal> totals = new ArrayList<>();
        for (BudgetCategory c : categories) {
            BigDecimal amount = Money.of(perCategory.get(c.id));
            totals.add(new CategoryTotal(c.id, c.name, c.color, c.savings, amount, Money.percent(amount, expenses)));
        }
        if (uncategorized.signum() > 0) {
            totals.add(new CategoryTotal(null, UNCATEGORIZED, UNCATEGORIZED_COLOR, false, uncategorized,
                    Money.percent(uncategorized, expenses)));
        }
        if (reserves.signum() > 0) {
            totals.add(new CategoryTotal(null, RESERVES_CATEGORY, RESERVES_COLOR, false, reserves,
                    Money.percent(reserves, expenses)));
        }
        totals.add(new CategoryTotal(null, SUBSCRIPTIONS_CATEGORY, SUBSCRIPTIONS_COLOR, false, subs,
                Money.percent(subs, expenses)));

        BigDecimal remaining = income.subtract(expenses);
        return new Summary(Money.of(income), Money.of(expenses), subs, reserves, Money.of(remaining),
                Money.percent(savings, income), Money.percent(expenses, income), totals);
    }

    // ---- intern -----------------------------------------------------------------------------

    private static BudgetCategory findCategory(long id) {
        BudgetCategory c = BudgetCategory.findById(id);
        if (c == null) {
            throw ApiException.notFound("Kategorie", id);
        }
        return c;
    }

    private static void ensureUniqueName(String name, Long ownId) {
        BudgetCategory existing = BudgetCategory.find("lower(name) = ?1", name.trim().toLowerCase()).firstResult();
        if (existing != null && !existing.id.equals(ownId)) {
            throw ApiException.conflict("Kategorie „" + name.trim() + "“ existiert bereits");
        }
    }

    private static void apply(BudgetCategory c, CategoryRequest r) {
        c.name = r.name().trim();
        c.color = r.color().toLowerCase();
        c.savings = Boolean.TRUE.equals(r.savings());
        c.accountId = AccountSet.checkAssignment(r.accountId(),
                c.savings ? AccountRule.CONTRIBUTION : AccountRule.SPENDING);
        c.sortOrder = r.sortOrder() == null ? 0 : r.sortOrder();
    }

    private static void apply(BudgetItem i, ItemRequest r) {
        i.name = r.name().trim();
        i.amount = Money.of(r.amount());
        i.type = r.type();
        i.note = r.note();
        if (r.type() == BudgetItemType.INCOME || r.categoryId() == null) {
            i.category = null;
        } else {
            i.category = findCategory(r.categoryId());
        }
    }
}
