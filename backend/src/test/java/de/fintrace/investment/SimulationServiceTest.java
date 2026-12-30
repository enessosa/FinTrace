package de.fintrace.investment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.fintrace.common.ApiException;
import de.fintrace.investment.PlanModel.Allocation;
import de.fintrace.investment.PlanModel.Phase;
import de.fintrace.investment.PlanModel.SimulationRequest;
import de.fintrace.investment.PlanModel.SimulationResult;
import de.fintrace.investment.PlanModel.YearPoint;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class SimulationServiceTest {

    private final SimulationService service = new SimulationService(new EtfCatalog() {
        @Override
        public Optional<Etf> byIsin(String isin) {
            return Optional.ofNullable(ETFS.get(isin));
        }
    });

    private static final Map<String, Etf> ETFS = Map.of(
            "IE00B4L5Y983", etf(0.20, 7.0, 15.0),
            "IE00BKM4GZ66", etf(0.18, 6.5, 20.0),
            "IE00B5BMR087", etf(0.07, 7.5, 16.0),
            "IE00BDBRDM35", etf(0.10, 2.5, 5.0));

    private static Etf etf(double ter, double expectedReturn, double volatility) {
        Etf etf = new Etf();
        etf.ter = ter;
        etf.expectedReturn = expectedReturn;
        etf.volatility = volatility;
        return etf;
    }

    @Test
    void withoutReturnTheValueEqualsTheDeposits() {
        SimulationResult r = SimulationService.simulate(1000, List.of(new Phase(100.0, 2)), 0, 0, 0);

        assertEquals(2, r.totalYears());
        assertEquals(3400.0, r.totalDeposits());
        assertEquals(3400.0, r.finalExpected());
        assertEquals(3400.0, r.finalP10());
        assertEquals(3400.0, r.finalP90());
    }

    @Test
    void initialCapitalGrowsByTheAnnualRate() {
        SimulationResult r = SimulationService.simulate(1000, List.of(new Phase(0.0, 1)), 0.06, 0, 0);

        assertEquals(1060.0, r.finalExpected(), 0.01);
    }

    @Test
    void phasesChangeTheMonthlyContribution() {
        SimulationResult r = SimulationService.simulate(0,
                List.of(new Phase(500.0, 10), new Phase(1000.0, 10), new Phase(0.0, 5)), 0, 0, 0);

        assertEquals(25, r.totalYears());
        assertEquals(500.0 * 120 + 1000.0 * 120, r.totalDeposits());
        assertEquals(List.of(10, 20), r.phaseBoundaries());
        assertEquals(60000.0, r.points().get(10).deposits());
        // Ruhephase: keine weiteren Einzahlungen
        assertEquals(r.points().get(20).deposits(), r.points().get(25).deposits());
    }

    @Test
    void inflationReducesTheRealValue() {
        SimulationResult r = SimulationService.simulate(1000, List.of(new Phase(0.0, 1)), 0, 0, 0.02);

        assertEquals(1000.0 / 1.02, r.finalExpectedReal(), 0.01);
    }

    @Test
    void percentilesAreOrderedAndDeterministic() {
        SimulationRequest request = new SimulationRequest(5000.0, 2.0,
                List.of(new Allocation("IE00B4L5Y983", 70.0), new Allocation("IE00BKM4GZ66", 30.0)),
                List.of(new Phase(500.0, 20)));

        SimulationResult first = service.simulate(request);
        SimulationResult second = service.simulate(request);

        assertEquals(first, second);
        for (YearPoint p : first.points()) {
            assertTrue(p.p10() <= p.p50() && p.p50() <= p.p90(), "Perzentile ungeordnet in Jahr " + p.year());
        }
        assertTrue(first.finalP10() < first.totalDeposits() * 2);
        assertTrue(first.finalP90() > first.finalExpected());
    }

    @Test
    void portfolioReturnIsWeightedAndNetOfCosts() {
        SimulationResult r = service.simulate(new SimulationRequest(0.0, 0.0,
                List.of(new Allocation("IE00B5BMR087", 50.0), new Allocation("IE00BDBRDM35", 50.0)),
                List.of(new Phase(100.0, 1))));

        // (7.5 - 0.07) * 0.5 + (2.5 - 0.10) * 0.5
        assertEquals(4.92, r.expectedReturn(), 0.001);
        assertEquals(10.5, r.volatility(), 0.001);
    }

    @Test
    void weightsMustAddUpTo100() {
        SimulationRequest request = new SimulationRequest(0.0, 0.0,
                List.of(new Allocation("IE00B4L5Y983", 60.0)), List.of(new Phase(100.0, 1)));

        ApiException e = assertThrows(ApiException.class, () -> service.simulate(request));
        assertEquals(400, e.status());
    }

    @Test
    void unknownEtfIsRejected() {
        SimulationRequest request = new SimulationRequest(0.0, 0.0,
                List.of(new Allocation("XX0000000000", 100.0)), List.of(new Phase(100.0, 1)));

        assertThrows(ApiException.class, () -> service.simulate(request));
    }

    @Test
    void totalDurationIsLimited() {
        SimulationRequest request = new SimulationRequest(0.0, 0.0,
                List.of(new Allocation("IE00B4L5Y983", 100.0)), List.of(new Phase(100.0, 40), new Phase(100.0, 30)));

        assertThrows(ApiException.class, () -> service.simulate(request));
    }

    @Test
    void percentileInterpolates() {
        assertEquals(1.5, SimulationService.percentile(new double[] {1, 2}, 0.5));
        assertEquals(1.0, SimulationService.percentile(new double[] {1}, 0.9));
    }
}
