package de.fintrace.account;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public final class AccountDtos {

    private AccountDtos() {
    }

    /** {@code id} fehlt bei neuen Konten. Bedeutung der Felder: siehe {@link Account}. */
    public record AccountRequest(
            Long id,
            @NotBlank @Size(max = 80) String name,
            @NotNull @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "Farbe im Format #rrggbb") String color,
            boolean active,
            @NotNull AccountRule rule,
            @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal targetAmount,
            boolean receivesIncome,
            boolean directDebit,
            boolean marketValued) {
    }

    public record AccountResponse(Long id, String name, String color, boolean active, AccountRule rule,
            BigDecimal targetAmount, boolean receivesIncome, boolean directDebit, boolean marketValued) {
        static AccountResponse of(Account a) {
            return new AccountResponse(a.id, a.name, a.color, a.active, a.rule, a.targetAmount, a.receivesIncome,
                    a.directDebit, a.marketValued);
        }
    }
}
