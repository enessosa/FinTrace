package de.fintrace.asset;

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

/** Sachwert oder Schuld in der Wertaufnahme. */
@Entity
@Table(name = "asset")
public class Asset extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 120)
    public String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    public AssetKind kind;

    /** {@code null}, wenn unbekannt oder bei Schulden. */
    @Column(name = "purchase_price", precision = 12, scale = 2)
    public BigDecimal purchasePrice;

    /** Marktpreis, bei Schulden der offene Betrag. */
    @Column(name = "market_value", nullable = false, precision = 12, scale = 2)
    public BigDecimal marketValue;

    @Column(name = "valued_on", nullable = false)
    public LocalDate valuedOn;

    @Column(length = 500)
    public String note;
}
