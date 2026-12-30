package de.fintrace.account;

import de.fintrace.account.AccountDtos.AccountRequest;
import de.fintrace.account.AccountDtos.AccountResponse;
import de.fintrace.budget.BudgetCategory;
import de.fintrace.common.ApiException;
import de.fintrace.common.Money;
import de.fintrace.month.Reserve;
import de.fintrace.subscription.Subscription;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;

@ApplicationScoped
public class AccountService {

    private final EntityManager em;

    public AccountService(EntityManager em) {
        this.em = em;
    }

    public List<AccountResponse> list() {
        return Account.listOrdered().stream().map(AccountResponse::of).toList();
    }

    /**
     * Speichert alle Konten auf einmal. Einzeln ginge es nicht, weil z. B. beim Wechsel des Gehaltskontos zwischendurch
     * keins oder zwei eingetragen wären.
     */
    @Transactional
    public List<AccountResponse> save(List<AccountRequest> request) {
        validate(request);
        Map<Long, Account> old = new HashMap<>();
        Account.listOrdered().forEach(a -> old.put(a.id, a));
        for (int i = 0; i < request.size(); i++) {
            AccountRequest r = request.get(i);
            Account a = r.id() == null ? new Account() : old.remove(r.id());
            if (a == null) {
                throw ApiException.notFound("Konto", r.id());
            }
            if (a.id != null && (!r.active() || r.rule() != a.rule)) {
                ensureUnassigned(a);
            }
            apply(a, r, i + 1);
            a.persist();
        }
        for (Account removed : old.values()) {
            ensureUnassigned(removed);
            if (hasBalances(removed)) {
                throw ApiException.conflict("„" + removed.name
                        + "“ kommt in Bestandsaufnahmen vor. Leg das Konto still, statt es zu löschen.");
            }
            removed.delete();
        }
        em.flush();
        return list();
    }

    private static void validate(List<AccountRequest> all) {
        Set<String> names = new HashSet<>();
        for (AccountRequest r : all) {
            String name = r.name().trim();
            if (!names.add(name.toLowerCase())) {
                throw ApiException.badRequest("Den Namen „" + name + "“ gibt es doppelt");
            }
            if ((r.rule() == AccountRule.TARGET_AMOUNT) != (r.targetAmount() != null)) {
                throw ApiException.badRequest(r.targetAmount() == null ? "„" + name + "“ braucht einen Zielbetrag"
                        : "„" + name + "“ hat einen Zielbetrag, aber eine andere Regel");
            }
            if (r.marketValued() && r.rule() != AccountRule.CONTRIBUTION) {
                throw ApiException.badRequest("„" + name + "“ kann nur im Wert schwanken, wenn darauf eingezahlt wird");
            }
        }
        List<AccountRequest> active = all.stream().filter(AccountRequest::active).toList();
        exactlyOne(active, AccountRequest::receivesIncome, "das Gehalt bekommen");
        exactlyOne(active, r -> r.rule() == AccountRule.REMAINDER, "den Rest bekommen");
        if (active.stream().noneMatch(r -> r.rule() == AccountRule.SPENDING)) {
            throw ApiException.badRequest("Es braucht mindestens ein aktives Konto für Ausgaben");
        }
        if (active.stream().filter(AccountRequest::marketValued).count() > 1) {
            throw ApiException.badRequest("Nur ein aktives Konto kann im Wert schwanken");
        }
        AccountRequest income = active.stream().filter(AccountRequest::receivesIncome).findFirst().orElseThrow();
        if (income.rule() == AccountRule.CONTRIBUTION) {
            throw ApiException.badRequest("Das Gehalt kann nicht auf „" + income.name().trim()
                    + "“ ankommen, weil darauf nur eingezahlt wird");
        }
        if (!income.directDebit()) {
            throw ApiException.badRequest("Vom Gehaltskonto „" + income.name().trim() + "“ muss abgebucht werden können");
        }
        if (active.stream().noneMatch(r -> r.rule() == AccountRule.RESERVES) && Reserve.count() > 0) {
            throw ApiException.badRequest("Es gibt Rückstellungen, dafür braucht es ein aktives Konto");
        }
    }

    private static void exactlyOne(List<AccountRequest> active, Predicate<AccountRequest> filter, String what) {
        long count = active.stream().filter(filter).count();
        if (count != 1) {
            throw ApiException.badRequest("Genau ein aktives Konto muss " + what + ", gerade sind es " + count);
        }
    }

    /** Sonst würde stillschweigend ein anderes Konto gelten. */
    private static void ensureUnassigned(Account a) {
        List<String> assigned = new ArrayList<>();
        BudgetCategory.<BudgetCategory>list("accountId", a.id).forEach(c -> assigned.add(c.name));
        Subscription.<Subscription>list("accountId", a.id).forEach(s -> assigned.add(s.name));
        Reserve.<Reserve>list("accountId", a.id).forEach(r -> assigned.add(r.name));
        if (!assigned.isEmpty()) {
            throw ApiException.conflict("„" + a.name + "“ ist noch zugeordnet: " + String.join(", ", assigned));
        }
    }

    private boolean hasBalances(Account a) {
        return ((Number) em.createNativeQuery("SELECT count(*) FROM account_balance WHERE account_id = ?1")
                .setParameter(1, a.id).getSingleResult()).longValue() > 0;
    }

    private static void apply(Account a, AccountRequest r, int sortOrder) {
        a.name = r.name().trim();
        a.color = r.color().toLowerCase();
        a.sortOrder = sortOrder;
        a.active = r.active();
        a.rule = r.rule();
        a.targetAmount = r.targetAmount() == null ? null : Money.of(r.targetAmount());
        a.receivesIncome = r.active() && r.receivesIncome();
        a.directDebit = r.directDebit();
        a.marketValued = r.marketValued();
    }
}
