package de.fintrace.investment;

import de.fintrace.common.ApiException;
import de.fintrace.investment.PlanModel.EtfRequest;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.util.List;
import java.util.Optional;

/** Bekannte ETFs mit ihren Annahmen, vorbelegt von Flyway und frei änderbar. */
@ApplicationScoped
public class EtfCatalog {

    public List<Etf> all() {
        return Etf.listAll(Sort.by("id"));
    }

    public Optional<Etf> byIsin(String isin) {
        return isin == null ? Optional.empty() : Etf.find("isin", normalize(isin)).firstResultOptional();
    }

    @Transactional
    public Etf create(EtfRequest request) {
        if (byIsin(request.isin()).isPresent()) {
            throw ApiException.conflict("Den ETF " + normalize(request.isin()) + " gibt es schon");
        }
        Etf etf = new Etf();
        etf.isin = normalize(request.isin());
        apply(etf, request);
        etf.persist();
        return etf;
    }

    /** Die ISIN bleibt, Sparpläne verweisen darauf. */
    @Transactional
    public Etf update(String isin, EtfRequest request) {
        Etf etf = find(isin);
        apply(etf, request);
        return etf;
    }

    @Transactional
    public void delete(String isin) {
        Etf etf = find(isin);
        List<String> plans = InvestmentPlan.<InvestmentPlan>listAll().stream()
                .filter(p -> p.allocations.stream().anyMatch(a -> a.isin().equals(etf.isin)))
                .map(p -> p.name).toList();
        if (!plans.isEmpty()) {
            throw ApiException.conflict("„" + etf.name + "“ steckt noch im Sparplan " + String.join(", ", plans));
        }
        etf.delete();
    }

    private Etf find(String isin) {
        return byIsin(isin).orElseThrow(() -> new ApiException(404, "ETF " + isin + " nicht gefunden"));
    }

    private static String normalize(String isin) {
        return isin.trim().toUpperCase();
    }

    private static void apply(Etf etf, EtfRequest r) {
        etf.name = r.name().trim();
        etf.index = r.index().trim();
        etf.assetClass = r.assetClass().trim();
        etf.ter = r.ter();
        etf.expectedReturn = r.expectedReturn();
        etf.volatility = r.volatility();
    }
}
