package de.fintrace.budget;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import io.quarkus.panache.common.Sort;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.List;

@Entity
@Table(name = "budget_category")
public class BudgetCategory extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, unique = true, length = 80)
    public String name;

    @Column(nullable = false, length = 7)
    public String color;

    /** Beträge dieser Kategorie zählen zur Sparquote und werden eingezahlt statt ausgegeben. */
    @Column(nullable = false)
    public boolean savings;

    @Column(name = "sort_order", nullable = false)
    public int sortOrder;

    /** Zugeordnetes Konto, {@code null} für das erste aktive Konto mit passender Regel. */
    @Column(name = "account_id")
    public Long accountId;

    public static List<BudgetCategory> listOrdered() {
        return listAll(Sort.by("sortOrder").and("name"));
    }
}
