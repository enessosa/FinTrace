package de.fintrace.investment;

import de.fintrace.common.ApiException;
import de.fintrace.common.Money;
import de.fintrace.investment.PlanModel.Allocation;
import de.fintrace.investment.PlanModel.Phase;
import de.fintrace.investment.PlanModel.SimulationRequest;
import de.fintrace.investment.PlanModel.SimulationResult;
import de.fintrace.investment.PlanModel.YearPoint;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * Simuliert die Entwicklung eines Sparplans.
 *
 * <ul>
 *   <li>Portfolio-Rendite = gewichtetes Mittel der Netto-Renditen (nach TER),
 *       Volatilität = gewichtetes Mittel (Korrelation 1, also konservativ).</li>
 *   <li>Erwarteter Verlauf: monatliche Verzinsung, Einzahlung zu Monatsbeginn.</li>
 *   <li>Bandbreite: Monte Carlo mit lognormalen Monatsrenditen und festem Seed, damit dieselben
 *       Eingaben immer dasselbe Ergebnis liefern.</li>
 * </ul>
 */
@ApplicationScoped
public class SimulationService {

    static final int PATHS = 1000;
    static final int MAX_YEARS = 60;
    static final long SEED = 42L;
    private static final double WEIGHT_TOLERANCE = 0.01;

    private final EtfCatalog catalog;

    public SimulationService(EtfCatalog catalog) {
        this.catalog = catalog;
    }

    public SimulationResult simulate(SimulationRequest request) {
        validate(request);
        double mu = netReturn(request.allocations());
        double sigma = 0;
        for (Allocation a : request.allocations()) {
            Etf etf = catalog.byIsin(a.isin()).orElseThrow();
            double w = a.weight() / 100.0;
            sigma += w * etf.volatility();
        }
        return simulate(orZero(request.initialCapital()), request.phases(), mu, sigma / 100.0,
                orZero(request.inflationRate()) / 100.0);
    }

    /** Erwartete Rendite p. a. nach Kosten als Dezimalzahl, gewichtet nach Allokation. */
    double netReturn(List<Allocation> allocations) {
        return allocations.stream()
                .mapToDouble(a -> a.weight() / 100.0 * catalog.byIsin(a.isin()).orElseThrow().netReturn())
                .sum() / 100.0;
    }

    static double monthlyRate(double yearly) {
        return Math.pow(1 + yearly, 1.0 / 12) - 1;
    }

    /**
     * Kern der Simulation mit fertigen Portfolio-Kennzahlen (Raten als Dezimalzahl, z. B. 0.07).
     */
    static SimulationResult simulate(double initialCapital, List<Phase> phases, double mu, double sigma,
            double inflation) {
        int[] monthlyPhase = expandPhases(phases);
        int months = monthlyPhase.length;
        int years = months / 12;

        double monthlyRate = monthlyRate(mu);
        double logMean = Math.log(1 + mu) / 12;
        double logSd = sigma / Math.sqrt(12);

        // erwarteter (deterministischer) Verlauf + Einzahlungen
        double[] deposits = new double[years + 1];
        double[] expected = new double[years + 1];
        deposits[0] = initialCapital;
        expected[0] = initialCapital;
        double value = initialCapital;
        double paid = initialCapital;
        for (int m = 0; m < months; m++) {
            double contribution = phases.get(monthlyPhase[m]).monthlyAmount();
            paid += contribution;
            value = (value + contribution) * (1 + monthlyRate);
            if ((m + 1) % 12 == 0) {
                deposits[(m + 1) / 12] = paid;
                expected[(m + 1) / 12] = value;
            }
        }

        // Monte Carlo
        double[][] byYear = new double[years + 1][PATHS];
        Random random = new Random(SEED);
        for (int p = 0; p < PATHS; p++) {
            double v = initialCapital;
            byYear[0][p] = v;
            for (int m = 0; m < months; m++) {
                v += phases.get(monthlyPhase[m]).monthlyAmount();
                v *= Math.exp(logMean + logSd * random.nextGaussian());
                if ((m + 1) % 12 == 0) {
                    byYear[(m + 1) / 12][p] = v;
                }
            }
        }

        List<YearPoint> points = new ArrayList<>(years + 1);
        for (int y = 0; y <= years; y++) {
            double[] sorted = byYear[y];
            Arrays.sort(sorted);
            double real = expected[y] / Math.pow(1 + inflation, y);
            points.add(new YearPoint(y, Money.cents(deposits[y]), Money.cents(expected[y]), Money.cents(real),
                    Money.cents(percentile(sorted, 0.10)), Money.cents(percentile(sorted, 0.50)),
                    Money.cents(percentile(sorted, 0.90))));
        }

        List<Integer> boundaries = new ArrayList<>();
        int acc = 0;
        for (int i = 0; i < phases.size() - 1; i++) {
            acc += phases.get(i).years();
            boundaries.add(acc);
        }

        YearPoint last = points.getLast();
        return new SimulationResult(Money.cents(mu * 100), Money.cents(sigma * 100), years, last.deposits(),
                last.expected(), last.expectedReal(), last.p10(), last.p50(), last.p90(), boundaries, points);
    }

    public void validate(SimulationRequest request) {
        double sum = 0;
        Set<String> seen = new HashSet<>();
        for (Allocation a : request.allocations()) {
            if (catalog.byIsin(a.isin()).isEmpty()) {
                throw ApiException.badRequest("Unbekannter ETF: " + a.isin());
            }
            if (!seen.add(a.isin().trim().toUpperCase())) {
                throw ApiException.badRequest("ETF doppelt in der Allokation: " + a.isin());
            }
            sum += a.weight();
        }
        if (Math.abs(sum - 100.0) > WEIGHT_TOLERANCE) {
            throw ApiException.badRequest("Die Gewichte müssen zusammen 100 % ergeben (aktuell "
                    + Money.cents(sum) + " %)");
        }
        int years = request.phases().stream().mapToInt(Phase::years).sum();
        if (years > MAX_YEARS) {
            throw ApiException.badRequest("Die Phasen dürfen zusammen höchstens " + MAX_YEARS
                    + " Jahre dauern (aktuell " + years + ")");
        }
    }

    /** Für jeden Monat der Index der Phase, zu der er gehört. */
    private static int[] expandPhases(List<Phase> phases) {
        int total = phases.stream().mapToInt(Phase::years).sum() * 12;
        int[] result = new int[total];
        int m = 0;
        for (int i = 0; i < phases.size(); i++) {
            for (int k = 0; k < phases.get(i).years() * 12; k++) {
                result[m++] = i;
            }
        }
        return result;
    }

    /** Perzentil mit linearer Interpolation auf einem sortierten Array. */
    static double percentile(double[] sorted, double q) {
        double pos = q * (sorted.length - 1);
        int lower = (int) Math.floor(pos);
        int upper = Math.min(lower + 1, sorted.length - 1);
        return sorted[lower] + (sorted[upper] - sorted[lower]) * (pos - lower);
    }

    private static double orZero(Double value) {
        return value == null ? 0.0 : value;
    }
}
