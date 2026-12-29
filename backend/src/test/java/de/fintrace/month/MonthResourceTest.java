package de.fintrace.month;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;

import de.fintrace.budget.BudgetItem;
import de.fintrace.subscription.Subscription;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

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
                .body("[0].target.main", equalTo(720.0f))
                // Rest nach Main, Rückstellungen und Depot: 2500 − 720 − 200 − 500
                .body("[0].target.savings", equalTo(1080.0f))
                .body("target.reserves", contains(200.0f, 400.0f, 600.0f, 0.0f));
    }

    @Test
    void amountsApplyOnceOrOnward() {
        amounts("2090-02", 3000, 600, 100, true);
        amounts("2090-03", 3500, 0, 0, false);
        given().get("/api/months/2090-01?count=4").then()
                .body("income", contains(0.0f, 3000.0f, 3500.0f, 3000.0f))
                .body("amountsOnce", contains(false, false, true, false))
                .body("investment", contains(500.0f, 600.0f, 0.0f, 600.0f))
                .body("spending", contains(0.0f, 100.0f, 0.0f, 100.0f));

        amounts("2090-03", 4000, 500, 0, true);
        given().get("/api/months/2090-02?count=3").then()
                .body("income", contains(3000.0f, 4000.0f, 4000.0f));
    }

    @Test
    void undistributedSalaryIsSpreadOverTheAccounts() {
        amounts("2090-01", 2000, 500, 300, true);
        fixedReserve(100, "2090-01");
        reserve("Steuer", 600, "2090-01", "2090-03");
        balance("2090-01", 2050, 50, false);

        given().get("/api/months/2090-01?count=4").then()
                .body("source", contains("MEASURED", "PROJECTED", "PROJECTED", "PROJECTED"))
                // Rückstellungen: 100 feste Rücklage, für die Steuer sind von 200 schon 50 da
                // 2050 − 300 Main − 250 Rückstellungen − 500 Depot bleiben fürs Sparkonto
                .body("target.main", everyItem(equalTo(300.0f)))
                .body("target.reserves", contains(300.0f, 600.0f, 900.0f, 400.0f))
                .body("target.depot", contains(6500.0f, 7000.0f, 7500.0f, 8000.0f))
                .body("target.savings", contains(1400.0f, 2300.0f, 3200.0f, 4300.0f))
                .body("[1].start.main", equalTo(2000.0f));
        // auch ein späterer Einstieg rechnet ab der Bestandsaufnahme
        given().get("/api/months/2090-03").then().body("[0].target.savings", equalTo(3200.0f));
    }

    @Test
    void distributedSalaryOnlyNeedsCorrections() {
        amounts("2090-01", 1121, 500, 40, true);
        fixedReserve(100, "2090-01");
        balance("2090-01", 266, 306, true);
        given().get("/api/months/2090-01?count=2").then()
                // Main ist um 226 zu hoch, Anlage und Rücklage sind schon überwiesen
                .body("[0].target.main", equalTo(40.0f))
                .body("[0].target.reserves", equalTo(306.0f))
                .body("[0].target.depot", equalTo(6000.0f))
                .body("[0].target.savings", equalTo(626.0f))
                // ab dem Folgemonat läuft alles wieder normal
                .body("[1].target.reserves", equalTo(406.0f))
                .body("[1].target.savings", equalTo(1107.0f));

        // fehlt etwas auf Rückstellungen, wird es auch nach dem Verteilen vorgeschlagen
        reserve("Steuer", 400, "2090-01", "2090-01");
        given().get("/api/months/2090-01").then()
                // 306 − 100 feste Rücklage = 206 für die Steuer
                .body("[0].target.reserves", equalTo(500.0f))
                .body("[0].target.savings", equalTo(432.0f));
    }

    @Test
    void differenceBetweenBalancesShowsWhatWasSpent() {
        amounts("2090-01", 2000, 500, 300, true);
        // Soll danach: Main 300, Sparkonto 1600 → ohne Depot 1900
        balance("2090-01", 2000, 0, false);
        // Ende Januar mit neuem Gehalt: 1900 + 2000 − 2250 − 400 = 1250 ausgegeben
        balance("2090-02", 2250, 0, false);
        given().get("/api/months/2090-01?count=3").then()
                .body("spentBefore", contains(null, 1250.0f, null))
                .body("[1].mainPlannedBefore", equalTo(300.0f));
        // schon verteilt: 500 sind im Depot und nicht ausgegeben
        balance("2090-02", 1750, 0, true);
        given().get("/api/months/2090-02").then().body("[0].spentBefore", equalTo(1250.0f));
    }

    @Test
    void shortfallIsReportedWhenSavingsRunOut() {
        // 600 auf Main + 400 gespart, gebraucht werden 1200 + 500
        amounts("2090-01", 1000, 500, 1200, true);
        balance("2090-01", 600, 0, false);
        given().get("/api/months/2090-01?count=2").then()
                .body("[0].target.savings", equalTo(0.0f))
                .body("[0].shortfall", equalTo(700.0f))
                .body("[1].start.main", equalTo(300.0f));

        given().delete("/api/months/2090-01/balance").then().statusCode(204);
        given().delete("/api/months/2090-01/balance").then().statusCode(404);
    }

    @Test
    void invalidInputIsRejected() {
        given().get("/api/months/2090-13").then().statusCode(400);
        given().get("/api/months/2090-01?count=0").then().statusCode(400);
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

    private static void amounts(String month, int income, int investment, int spending, boolean onward) {
        given().contentType(ContentType.JSON).body("""
                {"income":%d,"investment":%d,"spending":%d,"onward":%b}"""
                .formatted(income, investment, spending, onward))
                .put("/api/months/" + month + "/amounts").then().statusCode(204);
    }

    /** Sparkonto 400, Depot 6000. */
    private static void balance(String month, int main, int reserves, boolean distributed) {
        given().contentType(ContentType.JSON).body("""
                {"main":%d,"reserves":%d,"savings":400,"depot":6000,"distributed":%b}"""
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
