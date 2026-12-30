package de.fintrace.subscription;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class SubscriptionDtos {

    private SubscriptionDtos() {
    }

    public record SubscriptionRequest(
            @NotBlank @Size(max = 120) String name,
            @NotNull @DecimalMin("0.00") BigDecimal amount,
            @NotNull BillingCycle billingCycle,
            @Size(max = 80) String category,
            LocalDate startDate,
            Boolean active,
            @Size(max = 500) String note,
            Long accountId) {
    }

    public record SubscriptionResponse(Long id, String name, BigDecimal amount, BillingCycle billingCycle,
            String category, LocalDate startDate, boolean active, String note, BigDecimal monthlyCost,
            BigDecimal yearlyCost, Long accountId) {
        static SubscriptionResponse of(Subscription s) {
            return new SubscriptionResponse(s.id, s.name, s.amount, s.billingCycle, s.category, s.startDate,
                    s.active, s.note, s.monthlyCost(), s.yearlyCost(), s.accountId);
        }
    }

    public record CategoryCost(String category, BigDecimal monthly, BigDecimal yearly, int count) {
    }

    public record Summary(int activeCount, int totalCount, BigDecimal monthlyTotal, BigDecimal yearlyTotal,
            SubscriptionResponse mostExpensive, List<CategoryCost> categories) {
    }
}
