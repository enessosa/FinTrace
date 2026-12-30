package de.fintrace.month;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;

import de.fintrace.budget.BudgetItem;
import de.fintrace.investment.InvestmentPlan;
import de.fintrace.subscription.Subscription;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** Konten aus der Vorlage: 1 Main, 2 Rückstellungen, 3 Sparkonto, 4 Depot. */
@QuarkusTest
class MonthResourceTest {

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() -> {
            MonthAmounts.deleteAll();
            MonthBalance.deleteAll();
            Reserve.deleteAll();
            BudgetItem.deleteAll();
            Subscription.deleteAll();
            InvestmentPlan.deleteAll();
        });
    }

    @Test
    void withoutBalancesTheSalaryIsPlanned() {
        post("/api/budget/items", """
                {"name":"Gehalt","amount":2500,"type":"INCOME"}""");
        post("/api/budget/items", """
                {"name":"Miete","amount":700,"type":"EXPENSE"}""");
        long savingsCategory = given().get("/api/budget/categories").then().extract().jsonPath()
                .getLong("find { it.savings }.id");
        post("/api/budget/items", """
                {"name":"ETF","amount":500,"type":"EXPENSE","categoryId":%d}""".formatted(savingsCategory));
        post("/api/subscriptions", """
                {"name":"Netflix","amount":20,"billingCycle":"MONTHLY","startDate":"2090-01-10"}""");
        reserve("Steuer", 600, "2090-01", "2090-03");
        given().get("/api/months/2090-01?count=4").then().statusCode(200)
                .body("month", contains("2090-01", "2090-02", "2090-03", "2090-04"))
                .body("source", everyItem(equalTo("UNKNOWN")))
                // Miete + Netflix, ohne den ETF aus der Spar-Kategorie
                .body("[0].target.'1'", equalTo(720.0f))
                // Rest nach Main, Rückstellungen und Depot: 2500 − 720 − 200 − 500
                .body("[0].target.'3'", equalTo(1080.0f))
                .body("target.'2'", contains(200.0f, 400.0f, 600.0f, 0.0f));
    }

    @Test
    void budgetAppliesEveryMonthExceptForExceptions() {
        budget(3000, 600, 100);
        amounts("2090-03", 3500, 0, 50);
        given().get("/api/months/2090-02?count=3").then()
                .body("income", contains(3000.0f, 3500.0f, 3000.0f))
                .body("investment", contains(600.0f, 0.0f, 600.0f))
                .body("spending", contains(100.0f, 50.0f, 100.0f))
                .body("amountsOnce", contains(false, true, false));

        given().delete("/api/months/2090-03/amounts").then().statusCode(204);
        given().delete("/api/months/2090-03/amounts").then().statusCode(404);
        given().get("/api/months/2090-03").then().body("[0].income", equalTo(3000.0f));
    }

    @Test
    void undistributedSalaryIsSpreadOverTheAccounts() {
        budget(2000, 500, 300);
        fixedReserve(100, "2090-01");
        reserve("Steuer", 600, "2090-01", "2090-03");
        balance("2090-01", 2050, 50, false);

        given().get("/api/months/2090-01?count=4").then()
                .body("source", contains("MEASURED", "PROJECTED", "PROJECTED", "PROJECTED"))
                // 2050 + 50 + 400 − 300 Main − 300 Rückstellungen − 500 Depot bleiben fürs Sparkonto
                .body("target.'1'", everyItem(equalTo(300.0f)))
                .body("target.'2'", contains(300.0f, 600.0f, 900.0f, 400.0f))
                .body("target.'4'", contains(6500.0f, 7000.0f, 7500.0f, 8000.0f))
                .body("target.'3'", contains(1400.0f, 2300.0f, 3200.0f, 4300.0f))
                .body("[1].start.'1'", equalTo(2000.0f));
        // auch ein späterer Einstieg rechnet ab der Bestandsaufnahme
        given().get("/api/months/2090-03").then().body("[0].target.'3'", equalTo(3200.0f));
    }

    @Test
    void distributedSalaryOnlyNeedsCorrections() {
        budget(1121, 500, 240);
        post("/api/reserves", """
                {"name":"KV","amount":150,"alreadySaved":0,"startMonth":"2090-01","monthly":true,"debited":true}""");
        reserve("Ticket", 50, "2090-01", "2090-01");
        balance("2090-01", 266, 306, true);
        given().get("/api/months/2090-01?count=3").then()
                // Main ist um 26 und Rückstellungen um 106 zu hoch, beides geht aufs Sparkonto
                .body("target.'1'", everyItem(equalTo(240.0f)))
                .body("target.'2'", contains(200.0f, 150.0f, 150.0f))
                .body("[0].reserveMonths.needed", containsInAnyOrder(150.0f, 50.0f))
                .body("[0].target.'3'", equalTo(532.0f))
                .body("[0].target.'4'", equalTo(6000.0f))
                // ab dem Folgemonat zählt wieder das Gehalt: 1121 − 500 − 240 − 150 = 231
                .body("target.'3'", contains(532.0f, 763.0f, 994.0f))
                .body("[2].target.'4'", equalTo(7000.0f));
    }

    @Test
    void differenceBetweenBalancesShowsWhatWasSpent() {
        budget(2000, 500, 300);
        // Soll danach: Main 300, Sparkonto 1600 → ohne Depot 1900
        balance("2090-01", 2000, 0, false);
        // Ende Januar mit neuem Gehalt: 1900 + 2000 − 2250 − 400 = 1250 ausgegeben
        balance("2090-02", 2250, 0, false);
        given().get("/api/months/2090-01?count=3").then()
                .body("spentBefore", contains(null, 1250.0f, null))
                .body("[1].plannedBefore", equalTo(300.0f));
        // schon verteilt: 500 sind im Depot und nicht ausgegeben
        balance("2090-02", 1750, 0, true);
        given().get("/api/months/2090-02").then().body("[0].spentBefore", equalTo(1250.0f));
    }

    @Test
    void budgetCountsOnlyFixedReserves() {
        budget(1121, 500, 200);
        fixedReserve(150, "2090-01");
        reserve("Steuer", 90, "2090-01", "2090-03");
        given().get("/api/budget/summary").then().statusCode(200)
                .body("reservesMonthly", equalTo(150.0f))
                .body("remaining", equalTo(271.0f));
    }

    @Test
    void depotGrowsWithTheReturnOfTheSavingsPlan() {
        budget(1000, 500, 0);
        balance("2090-01", 0, 0, true);
        given().get("/api/months/2090-01").then().body("[0].expected.size()", equalTo(0));

        // Geldmarkt: 2,0 % − 0,1 % Kosten
        post("/api/investment-plans", """
                {"name":"Test","allocations":[{"isin":"LU0290358497","weight":100}],
                 "phases":[{"monthlyAmount":500,"years":1}]}""");
        given().get("/api/months/2090-01?count=2").then()
                // 6000 · 1,019^(1/12) + 500
                .body("expected.'4'", contains(6000.0f, 6509.42f))
                .body("target.'4'", contains(6000.0f, 6500.0f));
    }

    @Test
    void shortfallIsReportedWhenSavingsRunOut() {
        // 600 auf Main + 400 gespart, gebraucht werden 1200 + 500
        budget(1000, 500, 1200);
        balance("2090-01", 600, 0, false);
        given().get("/api/months/2090-01?count=2").then()
                .body("[0].target.'3'", equalTo(0.0f))
                .body("[0].shortfall", equalTo(700.0f))
                .body("[1].start.'1'", equalTo(300.0f));

        given().delete("/api/months/2090-01/balance").then().statusCode(204);
        given().delete("/api/months/2090-01/balance").then().statusCode(404);
    }

    /** Hält die Ergebnisse über mehrere Monate fest: ansparen, Ausnahme, zu wenig Geld und wieder erholen. */
    @Test
    void forecastCarriesReservesExceptionsAndShortfallsForward() {
        budget(2000, 500, 300);
        post("/api/reserves", """
                {"name":"KV","amount":150,"alreadySaved":0,"startMonth":"2090-01","monthly":true,"debited":true}""");
        reserve("Steuer", 600, "2090-01", "2090-03");
        balance("2090-01", 2050, 50, false);
        amounts("2090-03", 2000, 0, 5000);
        given().get("/api/months/2090-01?count=5").then()
                .body("start.'1'", contains(2050.0f, 2000.0f, 2000.0f, 850.0f, 1900.0f))
                .body("target.'1'", contains(300.0f, 300.0f, 5000.0f, 300.0f, 300.0f))
                .body("target.'2'", contains(350.0f, 550.0f, 750.0f, 150.0f, 150.0f))
                .body("target.'3'", contains(1350.0f, 2200.0f, 0.0f, 0.0f, 950.0f))
                .body("target.'4'", contains(6500.0f, 7000.0f, 7000.0f, 7500.0f, 8000.0f))
                .body("shortfall", contains(0.0f, 0.0f, 1150.0f, 100.0f, 0.0f))
                // Main und was im Vormonat vom Rückstellungskonto bezahlt wird
                .body("plannedBefore", contains(null, 450.0f, 450.0f, 5750.0f, 450.0f));
    }

    @Test
    void invalidInputIsRejected() {
        given().get("/api/months/2090-13").then().statusCode(400);
        given().get("/api/months/2090-01?count=0").then().statusCode(400);
        given().get("/api/months/2090-01?count=62").then().statusCode(400);
        given().get("/api/months/2090-01?count=61").then().statusCode(200).body("$", hasSize(61));
        given().contentType(ContentType.JSON).body("""
                {"name":"X","amount":10,"alreadySaved":0,"startMonth":"2090-02","dueMonth":"2090-01"}""")
                .post("/api/reserves").then().statusCode(400);
        given().contentType(ContentType.JSON).body("""
                {"name":"X","amount":10,"alreadySaved":11,"startMonth":"2090-01","dueMonth":"2090-01"}""")
                .post("/api/reserves").then().statusCode(400);
        given().contentType(ContentType.JSON).body("""
                {"name":"X","amount":10,"alreadySaved":0,"startMonth":"2090-01"}""")
                .post("/api/reserves").then().statusCode(400);
        given().delete("/api/reserves/999999").then().statusCode(404);
        given().get("/api/reserves").then().body("$", hasSize(0));
    }

    /** Allgemeiner Plan im Monatsbudget. */
    private static void budget(int income, int investment, int spending) {
        long savingsCategory = given().get("/api/budget/categories").then().extract().jsonPath()
                .getLong("find { it.savings }.id");
        post("/api/budget/items", """
                {"name":"Gehalt","amount":%d,"type":"INCOME"}""".formatted(income));
        post("/api/budget/items", """
                {"name":"ETF","amount":%d,"type":"EXPENSE","categoryId":%d}""".formatted(investment, savingsCategory));
        post("/api/budget/items", """
                {"name":"Ausgaben","amount":%d,"type":"EXPENSE"}""".formatted(spending));
    }

    private static void amounts(String month, int income, int investment, int spending) {
        given().contentType(ContentType.JSON).body("""
                {"income":%d,"investment":%d,"spending":%d}""".formatted(income, investment, spending))
                .put("/api/months/" + month + "/amounts").then().statusCode(204);
    }

    /** Sparkonto 400, Depot 6000. */
    private static void balance(String month, int main, int reserves, boolean distributed) {
        given().contentType(ContentType.JSON).body("""
                {"balances":{"1":%d,"2":%d,"3":400,"4":6000},"distributed":%b}"""
                .formatted(main, reserves, distributed))
                .put("/api/months/" + month + "/balance").then().statusCode(204);
    }

    private static void fixedReserve(int amount, String start) {
        post("/api/reserves", """
                {"name":"Rücklage","amount":%d,"alreadySaved":0,"startMonth":"%s","monthly":true}"""
                .formatted(amount, start));
    }

    private static void reserve(String name, int amount, String start, String due) {
        post("/api/reserves", """
                {"name":"%s","amount":%d,"alreadySaved":0,"startMonth":"%s","dueMonth":"%s"}"""
                .formatted(name, amount, start, due));
    }

    private static void post(String path, String json) {
        given().contentType(ContentType.JSON).body(json).post(path).then().statusCode(201);
    }
}
