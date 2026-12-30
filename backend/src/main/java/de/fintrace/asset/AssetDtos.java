package de.fintrace.asset;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

public final class AssetDtos {

    private AssetDtos() {
    }

    public record AssetRequest(
            @NotBlank @Size(max = 120) String name,
            @NotNull AssetKind kind,
            @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal purchasePrice,
            @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal marketValue,
            @NotNull LocalDate valuedOn,
            @Size(max = 500) String note) {
    }

    public record AssetResponse(Long id, String name, AssetKind kind, BigDecimal purchasePrice, BigDecimal marketValue,
            LocalDate valuedOn, String note) {
        static AssetResponse of(Asset a) {
            return new AssetResponse(a.id, a.name, a.kind, a.purchasePrice, a.marketValue, a.valuedOn, a.note);
        }
    }

    /**
     * Links Konten und Sachwerte, rechts Schulden, Rückstellungen und als Differenz das Reinvermögen.
     *
     * @param accountsMonth Monat der letzten Bestandsaufnahme, {@code null} wenn es keine gibt
     * @param accounts      Kontostände daraus je Konto (Id), sonst {@code null}
     * @param reserves      Bedarf für Rückstellungen: Geld, das schon verplant ist
     * @param total         Bilanzsumme
     * @param netWorth      total − debts − reserves
     * @param available     netWorth ohne Sachen, die nie verkauft werden
     */
    public record BalanceSheet(
            List<AssetResponse> items,
            YearMonth accountsMonth,
            Map<Long, BigDecimal> accounts,
            BigDecimal sellable,
            BigDecimal keep,
            BigDecimal debts,
            BigDecimal reserves,
            BigDecimal total,
            BigDecimal netWorth,
            BigDecimal available) {
    }
}
