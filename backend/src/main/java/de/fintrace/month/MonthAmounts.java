package de.fintrace.month;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Gehalt, Anlage und Sparbetrag – entweder nur für einen Monat oder ab diesem Monat. */
@Entity
@Table(name = "month_amounts")
public class MonthAmounts extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    /** Erster Tag des Monats. */
    @Column(nullable = false)
    public LocalDate month;

    @Column(nullable = false)
    public boolean onward;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal income;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal investment;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal savings;

    /** Soll zusätzlich zu den verplanten Ausgaben zum freien Ausgeben auf Main liegen. */
    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal spending;
}
