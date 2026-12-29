package de.fintrace.month;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;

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
            MonthEntry.deleteAll();
            Reserve.deleteAll();
            BudgetItem.deleteAll();
            Subscription.deleteAll();
        });
    }

    @Test
    void salaryMinusInvestmentMinusReservesIsTheRest() {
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
        post("/api/reserves", """
                {"name":"Steuer","amount":600,"alreadySaved":0,"startMonth":"2090-01","dueMonth":"2090-03"}""");
        post("/api/month-entries", """
                {"name":"TÜV","amount":150,"type":"EXPENSE","month":"2090-05","dueDate":"2090-01-20"}""");
        post("/api/month-entries", """
                {"name":"Friseur","amount":30,"type":"EXPENSE","month":"2090-01","done":true}""");

        given().get("/api/months/2090-01?count=4").then().statusCode(200)
                .body("month", contains("2090-01", "2090-02", "2090-03", "2090-04"))
                .body("[0].income", equalTo(2500.0f))
                .body("[0].investment", equalTo(500.0f))
                .body("[0].reserves", equalTo(200.0f))
                .body("[0].rest", equalTo(1800.0f))
                // Miete + Netflix + TÜV + Friseur, ohne den ETF aus der Spar-Kategorie
                .body("[0].mainNeeded", equalTo(900.0f))
                .body("[0].mainOpen", equalTo(150.0f))
                .body("[0].free", equalTo(900.0f))
                .body("[0].entries.name", contains("TÜV", "Friseur"))
                .body("[0].mainTarget", equalTo(900.0f))
                // im Fälligkeitsmonat muss alles da sein, danach nichts mehr
                .body("reservesNeeded", contains(200.0f, 400.0f, 600.0f, 0.0f))
                .body("reservesBalance", contains(200.0f, 400.0f, 0.0f, 0.0f))
                .body("reservesPayout", contains(0.0f, 0.0f, 600.0f, 0.0f))
                .body("[3].reserves", equalTo(0.0f));
    }

    @Test
    void amountsApplyOnceOrOnward() {
        amounts("2090-02", 3000, 600, 100, true);
        amounts("2090-03", 3500, 0, 0, false);
        given().get("/api/months/2090-01?count=4").then()
                .body("income", contains(0.0f, 3000.0f, 3500.0f, 3000.0f))
                .body("amountsOnce", contains(false, false, true, false))
                .body("investment", contains(500.0f, 600.0f, 0.0f, 600.0f))
                .body("savings", contains(0.0f, 100.0f, 0.0f, 100.0f));

        amounts("2090-03", 4000, 500, 0, true);
        given().get("/api/months/2090-02?count=3").then()
                .body("income", contains(3000.0f, 4000.0f, 4000.0f));
    }

    @Test
    void stocktakeReducesWhatMainAndReservesNeed() {
        amounts("2090-01", 2000, 500, 300, true);
        post("/api/reserves", """
                {"name":"Steuer","amount":600,"alreadySaved":0,"startMonth":"2090-01","dueMonth":"2090-03"}""");
        post("/api/month-entries", """
                {"name":"Reise","amount":400,"type":"EXPENSE","month":"2090-01"}""");
        given().get("/api/months/2090-01").then()
                .body("[0].start", nullValue())
                .body("[0].mainFromIncome", equalTo(400.0f))
                .body("[0].free", equalTo(600.0f));

        balance("2090-01", 1000, 250);
        given().get("/api/months/2090-01?count=3").then()
                // auf Main liegen schon 1000, auf Rückstellungen 250 statt der nötigen 200
                .body("[0].mainFromIncome", equalTo(0.0f))
                .body("[0].reserves", equalTo(0.0f))
                .body("[0].reservesPlanned", equalTo(200.0f))
                .body("[0].incomeLeft", equalTo(1200.0f))
                .body("[0].free", equalTo(1800.0f))
                .body("start.salary", contains("PENDING", null, null))
                .body("start.main", contains(1000.0f, 1800.0f, 2850.0f))
                .body("reserves", contains(0.0f, 150.0f, 200.0f))
                .body("end.reserves", contains(250.0f, 400.0f, 0.0f))
                .body("end.savings", contains(300.0f, 600.0f, 900.0f))
                .body("end.depot", contains(500.0f, 1000.0f, 1500.0f));
        // auch ein späterer Einstieg rechnet ab der Bestandsaufnahme
        given().get("/api/months/2090-03").then().body("[0].start.main", equalTo(2850.0f));

        // eine neue Bestandsaufnahme ersetzt die Hochrechnung; fehlendes Geld wird aufgefüllt
        balance("2090-02", -100, 0);
        given().get("/api/months/2090-02").then()
                .body("[0].start.salary", equalTo("PENDING"))
                .body("[0].mainFromIncome", equalTo(100.0f))
                .body("[0].reserves", equalTo(400.0f));

        given().delete("/api/months/2090-02/balance").then().statusCode(204);
        given().delete("/api/months/2090-02/balance").then().statusCode(404);
    }

    @Test
    void salaryAlreadyInTheBalancesIsNotCountedTwice() {
        amounts("2090-01", 1121, 500, 400, true);
        post("/api/month-entries", """
                {"name":"Abo","amount":40,"type":"EXPENSE","month":"2090-01"}""");

        salaryBalance("266.00", "DISTRIBUTED");
        given().get("/api/months/2090-01?count=2").then()
                .body("[0].mainFromIncome", equalTo(0.0f))
                .body("[0].free", equalTo(226.0f))
                .body("[0].end.savings", equalTo(400.0f))
                .body("[0].end.depot", equalTo(6000.0f))
                // ab dem Folgemonat zählt das nächste Gehalt wieder normal
                .body("[1].start.main", equalTo(226.0f))
                .body("[1].free", equalTo(447.0f))
                .body("[1].end.savings", equalTo(800.0f));

        // 266 + 1121: Gehalt ist da, aber Anlage und Sparen gehen noch ab
        salaryBalance("1387.00", "RECEIVED");
        given().get("/api/months/2090-01").then()
                .body("[0].start.main", equalTo(1387.0f))
                .body("[0].free", equalTo(447.0f))
                .body("[0].end.savings", equalTo(800.0f));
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
        given().delete("/api/reserves/999999").then().statusCode(404);
        given().get("/api/reserves").then().body("$", hasSize(0));
    }

    private static void amounts(String month, int income, int investment, int savings, boolean onward) {
        given().contentType(ContentType.JSON).body("""
                {"income":%d,"investment":%d,"savings":%d,"onward":%b}"""
                .formatted(income, investment, savings, onward))
                .put("/api/months/" + month + "/amounts").then().statusCode(204);
    }

    private static void salaryBalance(String main, String salary) {
        given().contentType(ContentType.JSON).body("""
                {"main":%s,"reserves":0,"savings":400,"depot":6000,"salary":"%s"}""".formatted(main, salary))
                .put("/api/months/2090-01/balance").then().statusCode(204);
    }

    private static void balance(String month, int main, int reserves) {
        given().contentType(ContentType.JSON).body("""
                {"main":%d,"reserves":%d,"savings":0,"depot":0,"salary":"PENDING"}""".formatted(main, reserves))
                .put("/api/months/" + month + "/balance").then().statusCode(204);
    }

    private static void post(String path, String json) {
        given().contentType(ContentType.JSON).body(json).post(path).then().statusCode(201);
    }
}
