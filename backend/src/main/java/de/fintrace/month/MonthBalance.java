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

/** Bestandsaufnahme für einen Monat: Kontostände am Ende des Vormonats, wenn das Gehalt da ist. */
@Entity
@Table(name = "month_balance")
public class MonthBalance extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    /** Erster Tag des Monats. */
    @Column(nullable = false, unique = true)
    public LocalDate month;

    /** Darf negativ sein (Dispo). */
    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal main;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal reserves;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal savings;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal depot;

    /** Gehalt ist schon auf die Konten verteilt, sonst liegt es komplett auf Main. */
    @Column(nullable = false)
    public boolean distributed;
}
