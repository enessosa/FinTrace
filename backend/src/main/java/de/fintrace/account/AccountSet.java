package de.fintrace.account;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.function.Predicate;

/** Alle Konten in ihrer Reihenfolge, auch inaktive. */
public record AccountSet(List<Account> all) {

    public static AccountSet load() {
        return new AccountSet(Account.listOrdered());
    }

    public Account income() {
        return required(a -> a.receivesIncome);
    }

    public Account remainder() {
        return required(a -> a.rule == AccountRule.REMAINDER);
    }

    /** Das erste aktive Konto mit dieser Regel, {@code null} wenn es keins gibt. */
    public Account first(AccountRule rule) {
        return active().stream().filter(a -> a.rule == rule).findFirst().orElse(null);
    }

    public List<Account> active() {
        return all.stream().filter(a -> a.active).toList();
    }

    private Account required(Predicate<Account> filter) {
        return active().stream().filter(filter).findFirst()
                .orElseThrow(() -> new NoSuchElementException("Kontenmodell unvollständig"));
    }
}
