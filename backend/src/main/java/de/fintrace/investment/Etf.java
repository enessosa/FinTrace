package de.fintrace.investment;

import com.fasterxml.jackson.annotation.JsonIgnore;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Ein ETF aus dem Katalog. Rendite und Volatilität sind grobe, langfristige Annahmen p. a. in Prozent
 * (vor Kosten), keine Prognose.
 */
@Entity
@Table(name = "etf")
public class Etf extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @JsonIgnore
    public Long id;

    @Column(nullable = false, unique = true, length = 12)
    public String isin;

    @Column(nullable = false, length = 120)
    public String name;

    @Column(name = "index_name", nullable = false, length = 120)
    public String index;

    @Column(name = "asset_class", nullable = false, length = 80)
    public String assetClass;

    @Column(nullable = false)
    public double ter;

    @Column(name = "expected_return", nullable = false)
    public double expectedReturn;

    @Column(nullable = false)
    public double volatility;

    /** Erwartete Rendite nach laufenden Kosten (TER) in Prozent. */
    public double netReturn() {
        return expectedReturn - ter;
    }
}
