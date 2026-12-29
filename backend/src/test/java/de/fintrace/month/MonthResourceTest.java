package de.fintrace.month;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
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
                .body("investment", contains(500.0f, 600.0f, 0.0f, 600.0f))
                .body("savings", contains(0.0f, 100.0f, 0.0f, 100.0f));

        amounts("2090-03", 4000, 500, 0, true);
        given().get("/api/months/2090-02?count=3").then()
                .body("income", contains(3000.0f, 4000.0f, 4000.0f));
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

    private static void post(String path, String json) {
        given().contentType(ContentType.JSON).body(json).post(path).then().statusCode(201);
    }
}
