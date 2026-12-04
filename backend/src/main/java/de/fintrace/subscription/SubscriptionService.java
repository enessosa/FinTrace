package de.fintrace.subscription;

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
        return Subscription.listActive().stream()
                .map(Subscription::monthlyCost)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2);
    }

    public Summary summary() {
        List<Subscription> all = Subscription.listAll();
        List<Subscription> active = all.stream().filter(s -> s.active).toList();

        BigDecimal monthly = BigDecimal.ZERO.setScale(2);
        BigDecimal yearly = BigDecimal.ZERO.setScale(2);
        Map<String, CategoryCost> byCategory = new TreeMap<>();
        for (Subscription s : active) {
            monthly = monthly.add(s.monthlyCost());
            yearly = yearly.add(s.yearlyCost());
            String key = s.category == null || s.category.isBlank() ? NO_CATEGORY : s.category.trim();
            CategoryCost old = byCategory.get(key);
            byCategory.put(key, old == null
                    ? new CategoryCost(key, s.monthlyCost(), s.yearlyCost(), 1)
                    : new CategoryCost(key, old.monthly().add(s.monthlyCost()),
                            old.yearly().add(s.yearlyCost()), old.count() + 1));
        }

        SubscriptionResponse mostExpensive = active.stream()
                .max(Comparator.comparing(Subscription::yearlyCost))
                .map(SubscriptionResponse::of)
                .orElse(null);
        List<CategoryCost> categories = byCategory.values().stream()
                .sorted(Comparator.comparing(CategoryCost::monthly).reversed())
                .toList();
        return new Summary(active.size(), all.size(), monthly, yearly, mostExpensive, categories);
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
    }
}
