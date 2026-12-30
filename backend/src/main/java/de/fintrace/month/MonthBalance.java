package de.fintrace.month;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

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

    /** Stand je Konto (Id). */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "account_balance", joinColumns = @JoinColumn(name = "month_balance_id"))
    @MapKeyColumn(name = "account_id")
    @Column(name = "amount", nullable = false, precision = 12, scale = 2)
    public Map<Long, BigDecimal> balances = new HashMap<>();

    /** Gehalt ist schon auf die Konten verteilt, sonst liegt es komplett auf dem Gehaltskonto. */
    @Column(nullable = false)
    public boolean distributed;
}
