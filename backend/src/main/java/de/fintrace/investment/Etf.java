package de.fintrace.investment;

/**
 * Ein ETF aus dem Katalog. Rendite und Volatilität sind grobe, langfristige Annahmen p. a. in Prozent
 * (vor Kosten), keine Prognose.
 */
public record Etf(String isin, String name, String index, String assetClass, double ter, double expectedReturn,
        double volatility) {

    /** Erwartete Rendite nach laufenden Kosten (TER) in Prozent. */
    public double netReturn() {
        return expectedReturn - ter;
    }
}
