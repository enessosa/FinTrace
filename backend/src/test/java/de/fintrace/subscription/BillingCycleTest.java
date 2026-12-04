package de.fintrace.subscription;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class BillingCycleTest {

    @Test
    void normalisesToMonthAndYear() {
        assertEquals(new BigDecimal("12.99"), BillingCycle.MONTHLY.monthly(new BigDecimal("12.99")));
        assertEquals(new BigDecimal("155.88"), BillingCycle.MONTHLY.yearly(new BigDecimal("12.99")));
        assertEquals(new BigDecimal("10.00"), BillingCycle.YEARLY.monthly(new BigDecimal("120")));
        assertEquals(new BigDecimal("20.00"), BillingCycle.QUARTERLY.monthly(new BigDecimal("60")));
        assertEquals(new BigDecimal("10.00"), BillingCycle.SEMI_ANNUAL.monthly(new BigDecimal("60")));
        // 52 Wochen: 10 € × 52 / 12
        assertEquals(new BigDecimal("43.33"), BillingCycle.WEEKLY.monthly(new BigDecimal("10")));
        assertEquals(new BigDecimal("520.00"), BillingCycle.WEEKLY.yearly(new BigDecimal("10")));
    }
}
