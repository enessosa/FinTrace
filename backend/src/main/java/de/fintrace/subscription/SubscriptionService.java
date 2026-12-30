package de.fintrace.subscription;

import de.fintrace.account.AccountRule;
import de.fintrace.account.AccountSet;
import de.fintrace.common.ApiException;
import de.fintrace.subscription.SubscriptionDtos.CategoryCost;
import de.fintrace.subscription.SubscriptionDtos.SubscriptionRequest;
import de.fintrace.subscription.SubscriptionDtos.SubscriptionResponse;
import de.fintrace.subscription.SubscriptionDtos.Summary;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@ApplicationScoped
public class SubscriptionService {

    static final String NO_CATEGORY = "Ohne Kategorie";

    public List<SubscriptionResponse> list() {
        return Subscription.<Subscription>listAll(Sort.by("name")).stream().map(SubscriptionResponse::of).toList();
    }

    @Transactional
    public SubscriptionResponse create(SubscriptionRequest request) {
        Subscription s = new Subscription();
        apply(s, request);
        s.persist();
        return SubscriptionResponse.of(s);
    }

    @Transactional
    public SubscriptionResponse update(long id, SubscriptionRequest request) {
        Subscription s = find(id);
        apply(s, request);
        return SubscriptionResponse.of(s);
    }

    @Transactional
    public void delete(long id) {
        find(id).delete();
    }

    /** Summe aller aktiven Abos pro Monat. */
    public BigDecimal monthlyTotal() {
        return monthlyTotal(Subscription.listActive());
    }

    static BigDecimal monthlyTotal(List<Subscription> active) {
        return BillingCycle.perMonth(active.stream()
                .map(Subscription::yearlyCost)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    public Summary summary() {
        return summarize(Subscription.listAll());
    }

    static Summary summarize(List<Subscription> all) {
        List<Subscription> active = all.stream().filter(s -> s.active).toList();

        BigDecimal yearly = BigDecimal.ZERO.setScale(2);
        Map<String, CategoryCost> byCategory = new TreeMap<>();
        for (Subscription s : active) {
            yearly = yearly.add(s.yearlyCost());
            String key = s.category == null || s.category.isBlank() ? NO_CATEGORY : s.category.trim();
            CategoryCost old = byCategory.get(key);
            byCategory.put(key, old == null
                    ? categoryCost(key, s.yearlyCost(), 1)
                    : categoryCost(key, old.yearly().add(s.yearlyCost()), old.count() + 1));
        }

        SubscriptionResponse mostExpensive = active.stream()
                .max(Comparator.comparing(Subscription::yearlyCost))
                .map(SubscriptionResponse::of)
                .orElse(null);
        List<CategoryCost> categories = byCategory.values().stream()
                .sorted(Comparator.comparing(CategoryCost::monthly).reversed())
                .toList();
        return new Summary(active.size(), all.size(), monthlyTotal(active), yearly, mostExpensive, categories);
    }

    private static CategoryCost categoryCost(String category, BigDecimal yearly, int count) {
        return new CategoryCost(category, BillingCycle.perMonth(yearly), yearly, count);
    }

    private static Subscription find(long id) {
        Subscription s = Subscription.findById(id);
        if (s == null) {
            throw ApiException.notFound("Abo", id);
        }
        return s;
    }

    private static void apply(Subscription s, SubscriptionRequest r) {
        s.name = r.name().trim();
        s.amount = r.amount();
        s.billingCycle = r.billingCycle();
        s.category = r.category() == null || r.category().isBlank() ? null : r.category().trim();
        s.startDate = r.startDate();
        s.active = r.active() == null || r.active();
        s.note = r.note();
        s.accountId = AccountSet.checkAssignment(r.accountId(), AccountRule.SPENDING);
    }
}
