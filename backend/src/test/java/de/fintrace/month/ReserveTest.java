package de.fintrace.month;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.math.BigDecimal;
import java.time.YearMonth;
import org.junit.jupiter.api.Test;

class ReserveTest {

    private static final YearMonth JAN = YearMonth.of(2027, 1);
    private static final YearMonth MAR = JAN.plusMonths(2);

    @Test
    void neededAmountGrowsEvenlyUntilDue() {
        Reserve r = dueInMarch("100.00", "0.00");
        assertNeeded("0.00", r, JAN.minusMonths(1));
        assertNeeded("33.33", r, JAN);
        assertNeeded("66.67", r, JAN.plusMonths(1));
        assertNeeded("100.00", r, MAR);
        assertNeeded("0.00", r, MAR.plusMonths(1));
    }

    @Test
    void alreadySavedMoneyIsNeededFromTheStart() {
        assertNeeded("200.00", dueInMarch("400.00", "100.00"), JAN);
    }

    @Test
    void unpaidMoneyStaysReserved() {
        Reserve r = dueInMarch("300.00", "0.00");
        YearMonth april = MAR.plusMonths(1);
        // Bestandsaufnahme Ende März, die Zahlung steht noch aus
        assertEquals(new BigDecimal("300.00"), r.neededIn(april, MAR, true));
        assertEquals(new BigDecimal("0.00"), r.balanceAtEndOf(april, MAR));
        // überfällig
        assertEquals(new BigDecimal("300.00"), r.neededIn(april, april, false));
        r.paidOn = MAR.atDay(30);
        assertEquals(new BigDecimal("0.00"), r.neededIn(april, MAR, true));
    }

    @Test
    void payingEarlyEndsSaving() {
        Reserve r = dueInMarch("300.00", "0.00");
        r.paidOn = JAN.atDay(20);
        assertNeeded("100.00", r, JAN);
        assertEquals(new BigDecimal("0.00"), r.balanceAtEndOf(JAN, JAN));
        assertNeeded("0.00", r, JAN.plusMonths(1));
    }

    @Test
    void fixedReserveIsEitherDebitedOrAccumulates() {
        Reserve r = dueInMarch("150.00", "0.00");
        r.dueMonth = null;
        r.monthly = true;
        assertNeeded("150.00", r, JAN);
        assertNeeded("450.00", r, MAR);
        assertEquals(new BigDecimal("450.00"), r.balanceAtEndOf(MAR, JAN));
        r.debited = true;
        assertNeeded("150.00", r, MAR);
        assertEquals(new BigDecimal("0.00"), r.balanceAtEndOf(MAR, JAN));
    }

    private static void assertNeeded(String expected, Reserve r, YearMonth month) {
        assertEquals(new BigDecimal(expected), r.neededIn(month, JAN, false));
    }

    private static Reserve dueInMarch(String amount, String saved) {
        Reserve r = new Reserve();
        r.name = "Test";
        r.amount = new BigDecimal(amount);
        r.alreadySaved = new BigDecimal(saved);
        r.startMonth = JAN.atDay(1);
        r.dueMonth = MAR.atDay(1);
        return r;
    }
}
