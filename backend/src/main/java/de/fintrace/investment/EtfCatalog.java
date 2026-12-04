package de.fintrace.investment;

import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Fest hinterlegte Liste bekannter, breit gestreuter UCITS-ETFs. */
@ApplicationScoped
public class EtfCatalog {

    private static final List<Etf> ETFS = List.of(
            new Etf("IE00B4L5Y983", "iShares Core MSCI World", "MSCI World", "Aktien Welt", 0.20, 7.0, 15.0),
            new Etf("IE00BK5BQT80", "Vanguard FTSE All-World (Acc)", "FTSE All-World", "Aktien Welt", 0.22, 7.0,
                    15.0),
            new Etf("IE00B3YLTY66", "SPDR MSCI ACWI IMI", "MSCI ACWI IMI", "Aktien Welt", 0.17, 7.0, 15.0),
            new Etf("IE00B5BMR087", "iShares Core S&P 500", "S&P 500", "Aktien USA", 0.07, 7.5, 16.0),
            new Etf("IE00B53SZB19", "iShares Nasdaq 100", "Nasdaq 100", "Aktien USA Tech", 0.33, 8.5, 22.0),
            new Etf("IE00BKM4GZ66", "iShares Core MSCI EM IMI", "MSCI Emerging Markets IMI", "Aktien Schwellenländer",
                    0.18, 6.5, 20.0),
            new Etf("IE00BF4RFH31", "iShares MSCI World Small Cap", "MSCI World Small Cap", "Aktien Nebenwerte",
                    0.35, 7.5, 19.0),
            new Etf("DE0002635307", "iShares STOXX Europe 600", "STOXX Europe 600", "Aktien Europa", 0.20, 6.0,
                    17.0),
            new Etf("DE0005933931", "iShares Core DAX", "DAX", "Aktien Deutschland", 0.16, 6.5, 20.0),
            new Etf("IE00BDBRDM35", "iShares Core Global Aggregate Bond EUR Hedged", "Bloomberg Global Aggregate",
                    "Anleihen", 0.10, 2.5, 5.0),
            new Etf("LU0290358497", "Xtrackers II EUR Overnight Rate Swap", "€STR", "Geldmarkt", 0.10, 2.0, 0.5));

    private static final Map<String, Etf> BY_ISIN = ETFS.stream()
            .collect(Collectors.toUnmodifiableMap(Etf::isin, Function.identity()));

    public List<Etf> all() {
        return ETFS;
    }

    public Optional<Etf> byIsin(String isin) {
        return Optional.ofNullable(isin == null ? null : BY_ISIN.get(isin.trim().toUpperCase()));
    }
}
