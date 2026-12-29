package de.fintrace.month;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class ReserveTest {

    private static final YearMonth JAN = YearMonth.of(2027, 1);

    @Test
    void ratesAddUpToTheMissingAmount() {
        Reserve r = reserve("100.00", "0.00", JAN, JAN.plusMonths(2));
        assertEquals(new BigDecimal("33.33"), r.contributionIn(JAN));
        BigDecimal sum = IntStream.range(-2, 6).mapToObj(i -> r.contributionIn(JAN.plusMonths(i)))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertEquals(new BigDecimal("100.00"), sum);
    }

    @Test
    void alreadySavedMoneyReducesTheRateAndCountsAsBalance() {
        Reserve r = reserve("400.00", "100.00", JAN, JAN.plusMonths(2));
        assertEquals(new BigDecimal("100.00"), r.contributionIn(JAN));
        assertEquals(new BigDecimal("200.00"), r.balanceAtEndOf(JAN, JAN));
        assertEquals(new BigDecimal("0.00"), r.balanceAtEndOf(JAN.minusMonths(1), JAN));
    }

    @Test
    void moneyLeavesInDueMonthButStaysReservedWhileOverdue() {
        Reserve r = reserve("300.00", "0.00", JAN, JAN.plusMonths(2));
        YearMonth due = JAN.plusMonths(2);
        assertEquals(new BigDecimal("0.00"), r.balanceAtEndOf(due, JAN));
        assertEquals(new BigDecimal("300.00"), r.balanceAtEndOf(due.plusMonths(1), due.plusMonths(1)));
        r.paidOn = due.plusMonths(1).atDay(5);
        assertEquals(new BigDecimal("0.00"), r.balanceAtEndOf(due.plusMonths(1), due.plusMonths(1)));
    }

    @Test
    void payingEarlyStopsFurtherRates() {
        Reserve r = reserve("300.00", "0.00", JAN, JAN.plusMonths(2));
        r.paidOn = JAN.atDay(20);
        assertEquals(new BigDecimal("100.00"), r.contributionIn(JAN));
        assertEquals(new BigDecimal("0.00"), r.contributionIn(JAN.plusMonths(1)));
        assertEquals(new BigDecimal("0.00"), r.balanceAtEndOf(JAN, JAN));
    }

    private static Reserve reserve(String amount, String saved, YearMonth start, YearMonth due) {
        Reserve r = new Reserve();
        r.name = "Test";
        r.amount = new BigDecimal(amount);
        r.alreadySaved = new BigDecimal(saved);
        r.startMonth = start.atDay(1);
        r.dueMonth = due.atDay(1);
        return r;
    }
}
