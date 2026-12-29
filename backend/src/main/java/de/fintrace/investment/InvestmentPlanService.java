package de.fintrace.investment;

import de.fintrace.common.ApiException;
import de.fintrace.investment.PlanModel.Allocation;
import de.fintrace.investment.PlanModel.PlanRequest;
import de.fintrace.investment.PlanModel.PlanResponse;
import de.fintrace.investment.PlanModel.SimulationResult;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalDouble;

@ApplicationScoped
public class InvestmentPlanService {

    private final SimulationService simulation;

    public InvestmentPlanService(SimulationService simulation) {
        this.simulation = simulation;
    }

    public List<PlanResponse> list() {
        return InvestmentPlan.<InvestmentPlan>listAll(Sort.by("name")).stream().map(PlanResponse::of).toList();
    }

    public PlanResponse get(long id) {
        return PlanResponse.of(find(id));
    }

    public SimulationResult simulate(long id) {
        InvestmentPlan p = find(id);
        return simulation.simulate(new PlanModel.SimulationRequest(p.initialCapital.doubleValue(),
                p.inflationRate.doubleValue(), p.allocations, p.phases));
    }

    /** Erwartete Monatsrendite des zuletzt angelegten Sparplans als Dezimalzahl, leer ohne Sparplan. */
    public OptionalDouble monthlyRate() {
        InvestmentPlan newest = InvestmentPlan.<InvestmentPlan>find("order by createdAt desc, id desc").firstResult();
        return newest == null ? OptionalDouble.empty()
                : OptionalDouble.of(SimulationService.monthlyRate(simulation.netReturn(newest.allocations)));
    }

    @Transactional
    public PlanResponse create(PlanRequest request) {
        simulation.validate(request.toSimulation());
        InvestmentPlan p = new InvestmentPlan();
        apply(p, request);
        p.persist();
        return PlanResponse.of(p);
    }

    @Transactional
    public PlanResponse update(long id, PlanRequest request) {
        simulation.validate(request.toSimulation());
        InvestmentPlan p = find(id);
        apply(p, request);
        p.flush();
        return PlanResponse.of(p);
    }

    @Transactional
    public void delete(long id) {
        find(id).delete();
    }

    private static InvestmentPlan find(long id) {
        InvestmentPlan p = InvestmentPlan.findById(id);
        if (p == null) {
            throw ApiException.notFound("Sparplan", id);
        }
        return p;
    }

    private static void apply(InvestmentPlan p, PlanRequest r) {
        p.name = r.name().trim();
        p.initialCapital = decimal(r.initialCapital(), 2);
        p.inflationRate = decimal(r.inflationRate(), 2);
        p.allocations = new ArrayList<>(r.allocations().stream()
                .map(a -> new Allocation(a.isin().trim().toUpperCase(), a.weight()))
                .toList());
        p.phases = new ArrayList<>(r.phases());
    }

    private static BigDecimal decimal(Double value, int scale) {
        return BigDecimal.valueOf(value == null ? 0.0 : value).setScale(scale, RoundingMode.HALF_UP);
    }
}
