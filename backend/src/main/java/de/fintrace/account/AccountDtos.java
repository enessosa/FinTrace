package de.fintrace.account;

import java.math.BigDecimal;

public final class AccountDtos {

    private AccountDtos() {
    }

    /** Bedeutung der Felder: siehe {@link Account}. */
    public record AccountResponse(Long id, String name, String color, boolean active, AccountRule rule,
            BigDecimal targetAmount, boolean receivesIncome, boolean directDebit, boolean marketValued) {
        static AccountResponse of(Account a) {
            return new AccountResponse(a.id, a.name, a.color, a.active, a.rule, a.targetAmount, a.receivesIncome,
                    a.directDebit, a.marketValued);
        }
    }
}
