package de.fintrace.account;

import de.fintrace.common.ApiException;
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

    /** Das zugeordnete Konto, ohne Zuordnung das erste mit dieser Regel; {@code null} wenn es keins gibt. */
    public Account resolve(Long assigned, AccountRule rule) {
        return active().stream().filter(a -> a.id.equals(assigned) && a.rule == rule).findFirst().orElse(first(rule));
    }

    /** Prüft eine Zuordnung aus einer Anfrage. */
    public static Long checkAssignment(Long id, AccountRule rule) {
        if (id != null && load().active().stream().noneMatch(a -> a.id.equals(id) && a.rule == rule)) {
            throw ApiException.badRequest("Dieses Konto passt hier nicht");
        }
        return id;
    }

    public List<Account> active() {
        return all.stream().filter(a -> a.active).toList();
    }

    private Account required(Predicate<Account> filter) {
        return active().stream().filter(filter).findFirst()
                .orElseThrow(() -> new NoSuchElementException("Kontenmodell unvollständig"));
    }
}
