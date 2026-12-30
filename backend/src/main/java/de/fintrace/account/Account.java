package de.fintrace.account;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import io.quarkus.panache.common.Sort;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.List;

/** Ein Konto mit der Regel, nach der sein Soll-Stand berechnet wird. */
@Entity
@Table(name = "account")
public class Account extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 80)
    public String name;

    @Column(nullable = false, length = 7)
    public String color;

    @Column(name = "sort_order", nullable = false)
    public int sortOrder;

    /** Inaktive Konten bleiben für alte Bestandsaufnahmen erhalten, geplant wird nicht mehr mit ihnen. */
    @Column(nullable = false)
    public boolean active = true;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    public AccountRule rule;

    /** Nur bei {@link AccountRule#TARGET_AMOUNT}. */
    @Column(name = "target_amount", precision = 12, scale = 2)
    public BigDecimal targetAmount;

    /** Hier kommt das Gehalt an. */
    @Column(name = "receives_income", nullable = false)
    public boolean receivesIncome;

    /** Von hier kann abgebucht werden. Sonst muss das Geld vorher aufs Gehaltskonto. */
    @Column(name = "direct_debit", nullable = false)
    public boolean directDebit;

    /** Der Wert schwankt: zählt nicht zu „Ausgegeben“ und wächst mit der Rendite des neuesten Sparplans. */
    @Column(name = "market_valued", nullable = false)
    public boolean marketValued;

    public static List<Account> listOrdered() {
        return listAll(Sort.by("sortOrder").and("id"));
    }
}
