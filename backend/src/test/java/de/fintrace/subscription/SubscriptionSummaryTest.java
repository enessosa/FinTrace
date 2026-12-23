package de.fintrace.subscription;

import static org.junit.jupiter.api.Assertions.assertEquals;

import de.fintrace.subscription.SubscriptionDtos.CategoryCost;
import de.fintrace.subscription.SubscriptionDtos.Summary;
import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class SubscriptionSummaryTest {

    @Test
    void monthlyTotalIsRoundedAfterSumming() {
        // einzeln gerundet wären es 12 × 0,83 = 9,96
        List<Subscription> subs = Collections.nCopies(12, subscription("10.00", BillingCycle.YEARLY, true));

        assertEquals(new BigDecimal("10.00"), SubscriptionService.monthlyTotal(subs));
    }

    @Test
    void summaryRoundsTotalsAndCategoriesAfterSumming() {
        List<Subscription> subs = Collections.nCopies(12, subscription("10.00", BillingCycle.YEARLY, true));

        Summary summary = SubscriptionService.summarize(subs);

        assertEquals(new BigDecimal("10.00"), summary.monthlyTotal());
        assertEquals(new BigDecimal("120.00"), summary.yearlyTotal());
        assertEquals(List.of(new CategoryCost("Test", new BigDecimal("10.00"), new BigDecimal("120.00"), 12)),
                summary.categories());
    }

    @Test
    void mixedCyclesAndPausedSubscriptions() {
        Summary summary = SubscriptionService.summarize(List.of(
                subscription("10.00", BillingCycle.WEEKLY, true),
                subscription("13.99", BillingCycle.MONTHLY, true),
                subscription("99.00", BillingCycle.MONTHLY, false)));

        // (520 + 167,88) / 12 = 57,323…
        assertEquals(new BigDecimal("57.32"), summary.monthlyTotal());
        assertEquals(new BigDecimal("687.88"), summary.yearlyTotal());
        assertEquals(2, summary.activeCount());
    }

    @Test
    void noSubscriptionsCostNothing() {
        assertEquals(new BigDecimal("0.00"), SubscriptionService.monthlyTotal(List.of()));
    }

    private static Subscription subscription(String amount, BillingCycle cycle, boolean active) {
        Subscription s = new Subscription();
        s.name = "Abo";
        s.amount = new BigDecimal(amount);
        s.billingCycle = cycle;
        s.category = "Test";
        s.active = active;
        return s;
    }
}
