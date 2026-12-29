package de.fintrace.asset;

import de.fintrace.asset.AssetDtos.AssetRequest;
import de.fintrace.asset.AssetDtos.AssetResponse;
import de.fintrace.asset.AssetDtos.BalanceSheet;
import de.fintrace.common.ApiException;
import de.fintrace.common.Money;
import de.fintrace.month.MonthBalance;
import de.fintrace.month.MonthDtos.Balances;
import de.fintrace.month.Reserve;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;

@ApplicationScoped
public class AssetService {

    private static final ZoneId ZONE = ZoneId.of("Europe/Berlin");

    @Transactional
    public BalanceSheet balanceSheet() {
        List<Asset> items = Asset.listAll(Sort.descending("marketValue").and("name"));
        BigDecimal sellable = sum(items, AssetKind.SELLABLE);
        BigDecimal keep = sum(items, AssetKind.KEEP);
        BigDecimal debts = sum(items, AssetKind.DEBT);

        MonthBalance b = MonthBalance.find("order by month desc").firstResult();
        BigDecimal cash = Money.of(BigDecimal.ZERO);
        BigDecimal reserves = cash;
        if (b != null) {
            YearMonth month = YearMonth.from(b.month);
            YearMonth current = YearMonth.now(ZONE);
            cash = b.main.add(b.reserves).add(b.savings).add(b.depot);
            reserves = Reserve.<Reserve>listAll().stream().map(r -> r.neededIn(month, current, true))
                    .reduce(reserves, BigDecimal::add);
        }
        BigDecimal total = cash.add(sellable).add(keep);
        BigDecimal netWorth = total.subtract(debts).subtract(reserves);
        return new BalanceSheet(items.stream().map(AssetResponse::of).toList(),
                b == null ? null : YearMonth.from(b.month),
                b == null ? null : new Balances(b.main, b.reserves, b.savings, b.depot),
                sellable, keep, debts, reserves, total, netWorth, netWorth.subtract(keep));
    }

    @Transactional
    public AssetResponse create(AssetRequest request) {
        Asset a = new Asset();
        apply(a, request);
        a.persist();
        return AssetResponse.of(a);
    }

    @Transactional
    public AssetResponse update(long id, AssetRequest request) {
        Asset a = Asset.findById(id);
        if (a == null) {
            throw ApiException.notFound("Eintrag", id);
        }
        apply(a, request);
        return AssetResponse.of(a);
    }

    @Transactional
    public void delete(long id) {
        if (!Asset.deleteById(id)) {
            throw ApiException.notFound("Eintrag", id);
        }
    }

    private static void apply(Asset a, AssetRequest r) {
        a.name = r.name().trim();
        a.kind = r.kind();
        a.purchasePrice = r.kind() == AssetKind.DEBT || r.purchasePrice() == null ? null : Money.of(r.purchasePrice());
        a.marketValue = Money.of(r.marketValue());
        a.valuedOn = r.valuedOn();
        a.note = r.note();
    }

    private static BigDecimal sum(List<Asset> items, AssetKind kind) {
        return Money.of(items.stream().filter(a -> a.kind == kind).map(a -> a.marketValue)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
    }
}
