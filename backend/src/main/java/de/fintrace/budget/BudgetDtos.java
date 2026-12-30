package de.fintrace.budget;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

public final class BudgetDtos {

    private BudgetDtos() {
    }

    public record CategoryRequest(
            @NotBlank @Size(max = 80) String name,
            @NotNull @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "Farbe im Format #rrggbb") String color,
            Boolean savings,
            Integer sortOrder,
            Long accountId) {
    }

    public record CategoryResponse(Long id, String name, String color, boolean savings, int sortOrder,
            Long accountId) {
        static CategoryResponse of(BudgetCategory c) {
            return new CategoryResponse(c.id, c.name, c.color, c.savings, c.sortOrder, c.accountId);
        }
    }

    public record ItemRequest(
            @NotBlank @Size(max = 120) String name,
            @NotNull @DecimalMin("0.00") BigDecimal amount,
            @NotNull BudgetItemType type,
            Long categoryId,
            @Size(max = 500) String note) {
    }

    public record ItemResponse(Long id, String name, BigDecimal amount, BudgetItemType type, Long categoryId,
            String note) {
        static ItemResponse of(BudgetItem i) {
            return new ItemResponse(i.id, i.name, i.amount, i.type, i.category == null ? null : i.category.id,
                    i.note);
        }
    }

    /** Summe einer Kategorie. {@code id == null} steht für virtuelle Kategorien (Abos, Rückstellungen …). */
    public record CategoryTotal(Long id, String name, String color, boolean savings, BigDecimal amount,
            double share) {
    }

    public record Summary(
            BigDecimal totalIncome,
            BigDecimal totalExpenses,
            BigDecimal subscriptionsMonthly,
            BigDecimal reservesMonthly,
            BigDecimal remaining,
            double savingsRate,
            double plannedShare,
            List<CategoryTotal> categories) {
    }
}
