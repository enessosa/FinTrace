package de.fintrace.month;

import de.fintrace.budget.BudgetItemType;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Einmalige Einnahme oder Ausgabe auf dem Main-Konto in genau einem Monat. */
@Entity
@Table(name = "month_entry")
public class MonthEntry extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 120)
    public String name;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    public BudgetItemType type;

    /** Erster Tag des Monats. */
    @Column(nullable = false)
    public LocalDate month;

    /** Genaues Datum, falls bekannt. */
    @Column(name = "due_date")
    public LocalDate dueDate;

    /** Bezahlt bzw. eingegangen. */
    @Column(nullable = false)
    public boolean done;
}
