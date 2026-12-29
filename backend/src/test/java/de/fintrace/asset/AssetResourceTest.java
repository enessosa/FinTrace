package de.fintrace.asset;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;

import de.fintrace.month.MonthBalance;
import de.fintrace.month.Reserve;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class AssetResourceTest {

    @AfterEach
    void cleanUp() {
        QuarkusTransaction.requiringNew().run(() -> {
            Asset.deleteAll();
            MonthBalance.deleteAll();
            Reserve.deleteAll();
        });
    }

    @Test
    void balanceSheetCombinesAccountsThingsAndDebts() {
        create("Fahrrad", "SELLABLE", "900", 600);
        create("Laptop", "KEEP", "1500", 800);
        create("Privatkredit", "DEBT", "5", 300);
        given().contentType(ContentType.JSON).body("""
                {"main":200,"reserves":300,"savings":400,"depot":5500,"distributed":true}""")
                .put("/api/months/2090-01/balance").then().statusCode(204);
        given().contentType(ContentType.JSON).body("""
                {"name":"KV","amount":150,"alreadySaved":0,"startMonth":"2090-01","monthly":true,"debited":true}""")
                .post("/api/reserves").then().statusCode(201);

        given().get("/api/balance-sheet").then().statusCode(200)
                .body("items.name", contains("Laptop", "Fahrrad", "Privatkredit"))
                // Schulden haben keinen Kaufpreis
                .body("items.purchasePrice", contains(1500.0f, 900.0f, null))
                .body("accountsMonth", equalTo("2090-01"))
                .body("accounts.depot", equalTo(5500.0f))
                .body("total", equalTo(7800.0f))
                .body("debts", equalTo(300.0f))
                .body("reserves", equalTo(150.0f))
                .body("netWorth", equalTo(7350.0f))
                .body("available", equalTo(6550.0f));
    }

    @Test
    void worksWithoutAccountsAndAllowsChanges() {
        int id = create("Kamera", "SELLABLE", "null", 250);
        given().contentType(ContentType.JSON).body(json("Kamera", "KEEP", "null", 200))
                .put("/api/assets/" + id).then().statusCode(200).body("kind", equalTo("KEEP"));
        given().get("/api/balance-sheet").then()
                .body("accounts", equalTo(null))
                .body("netWorth", equalTo(200.0f))
                .body("available", equalTo(0.0f));

        given().delete("/api/assets/" + id).then().statusCode(204);
        given().delete("/api/assets/" + id).then().statusCode(404);
        given().contentType(ContentType.JSON).body(json("X", "SELLABLE", "null", -1))
                .post("/api/assets").then().statusCode(400);
    }

    private static int create(String name, String kind, String purchasePrice, int marketValue) {
        return given().contentType(ContentType.JSON).body(json(name, kind, purchasePrice, marketValue))
                .post("/api/assets").then().statusCode(201).extract().path("id");
    }

    private static String json(String name, String kind, String purchasePrice, int marketValue) {
        return """
                {"name":"%s","kind":"%s","purchasePrice":%s,"marketValue":%d,"valuedOn":"2026-12-29"}"""
                .formatted(name, kind, purchasePrice, marketValue);
    }
}
