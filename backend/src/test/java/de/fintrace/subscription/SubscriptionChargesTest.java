package de.fintrace.subscription;

import static org.junit.jupiter.api.Assertions.assertEquals;

import de.fintrace.subscription.Subscription.Charge;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;

class SubscriptionChargesTest {

    @Test
    void yearlySubscriptionIsChargedOnlyInItsMonth() {
        Subscription s = subscription(BillingCycle.YEARLY, LocalDate.of(2025, 3, 15));
        assertEquals(List.of(LocalDate.of(2027, 3, 15)), dates(s, YearMonth.of(2027, 3)));
        assertEquals(List.of(), dates(s, YearMonth.of(2027, 4)));
        assertEquals(List.of(), dates(s, YearMonth.of(2024, 3)));
    }

    @Test
    void monthEndIsKeptAfterFebruary() {
        Subscription s = subscription(BillingCycle.MONTHLY, LocalDate.of(2027, 1, 31));
        assertEquals(List.of(LocalDate.of(2027, 2, 28)), dates(s, YearMonth.of(2027, 2)));
        assertEquals(List.of(LocalDate.of(2027, 3, 31)), dates(s, YearMonth.of(2027, 3)));
    }

    @Test
    void weeklySubscriptionIsChargedSeveralTimes() {
        Subscription s = subscription(BillingCycle.WEEKLY, LocalDate.of(2027, 1, 1));
        assertEquals(5, dates(s, YearMonth.of(2027, 1)).size());
    }

    @Test
    void withoutStartDateTheMonthlyAverageCounts() {
        Subscription s = subscription(BillingCycle.YEARLY, null);
        assertEquals(List.of(new Charge("Abo", new BigDecimal("10.00"), null)), s.chargesIn(YearMonth.of(2027, 1)));
    }

    private static List<LocalDate> dates(Subscription s, YearMonth month) {
        return s.chargesIn(month).stream().map(Charge::date).toList();
    }

    private static Subscription subscription(BillingCycle cycle, LocalDate start) {
        Subscription s = new Subscription();
        s.name = "Abo";
        s.amount = new BigDecimal("120.00");
        s.billingCycle = cycle;
        s.startDate = start;
        return s;
    }
}
