package de.fintrace.investment;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Bausteine eines Sparplans: Allokation, Phasen und die Ein-/Ausgabeformate der API. */
public final class PlanModel {

    private PlanModel() {
    }

    /** Bedeutung der Felder: siehe {@link Etf}. */
    public record EtfRequest(
            @NotNull @Pattern(regexp = "\\s*[A-Za-z]{2}[A-Za-z0-9]{9}[0-9]\\s*", message = "Die ISIN hat 12 Zeichen, z. B. IE00B4L5Y983") String isin,
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Size(max = 120) String index,
            @NotBlank @Size(max = 80) String assetClass,
            @NotNull @DecimalMin("0") @DecimalMax("10") Double ter,
            @NotNull @DecimalMin("-20") @DecimalMax("30") Double expectedReturn,
            @NotNull @DecimalMin("0") @DecimalMax("100") Double volatility) {
    }

    /** Anteil eines ETFs am Portfolio in Prozent. */
    public record Allocation(@NotBlank String isin, @NotNull @DecimalMin("0.01") @DecimalMax("100") Double weight) {
    }

    /** Eine Phase: so viel wird für so viele Jahre monatlich eingezahlt. */
    public record Phase(@NotNull @DecimalMin("0") @DecimalMax("1000000") Double monthlyAmount,
            @NotNull @Min(1) @Max(60) Integer years) {
    }

    /** Eingaben einer Simulation (ein Plan ohne Namen). */
    public record SimulationRequest(
            @DecimalMin("0") @DecimalMax("100000000") Double initialCapital,
            @DecimalMin("0") @DecimalMax("20") Double inflationRate,
            @NotEmpty @Size(max = 20) List<@Valid Allocation> allocations,
            @NotEmpty @Size(max = 20) List<@Valid Phase> phases) {
    }

    public record PlanRequest(
            @NotBlank @Size(max = 120) String name,
            @DecimalMin("0") @DecimalMax("100000000") Double initialCapital,
            @DecimalMin("0") @DecimalMax("20") Double inflationRate,
            @NotEmpty @Size(max = 20) List<@Valid Allocation> allocations,
            @NotEmpty @Size(max = 20) List<@Valid Phase> phases) {

        SimulationRequest toSimulation() {
            return new SimulationRequest(initialCapital, inflationRate, allocations, phases);
        }
    }

    public record PlanResponse(Long id, String name, BigDecimal initialCapital, BigDecimal inflationRate,
            List<Allocation> allocations, List<Phase> phases, OffsetDateTime createdAt, OffsetDateTime updatedAt) {
        static PlanResponse of(InvestmentPlan p) {
            return new PlanResponse(p.id, p.name, p.initialCapital, p.inflationRate, p.allocations, p.phases,
                    p.createdAt, p.updatedAt);
        }
    }

    public record YearPoint(int year, double deposits, double expected, double expectedReal, double p10, double p50,
            double p90) {
    }

    public record SimulationResult(
            double expectedReturn,
            double volatility,
            int totalYears,
            double totalDeposits,
            double finalExpected,
            double finalExpectedReal,
            double finalP10,
            double finalP50,
            double finalP90,
            List<Integer> phaseBoundaries,
            List<YearPoint> points) {
    }
}
