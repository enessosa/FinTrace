package de.fintrace.budget;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItems;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class BudgetResourceTest {

    @AfterEach
    void cleanUp() {
        given().get("/api/budget/items").then().extract().jsonPath().getList("id", Long.class)
                .forEach(id -> given().delete("/api/budget/items/" + id).then().statusCode(204));
        given().get("/api/subscriptions").then().extract().jsonPath().getList("id", Long.class)
                .forEach(id -> given().delete("/api/subscriptions/" + id).then().statusCode(204));
    }

    @Test
    void defaultCategoriesAreSeeded() {
        given().get("/api/budget/categories").then()
                .statusCode(200)
                .body("name", hasItems("Wohnen", "Lebensmittel", "Sparen & Investieren"));
    }

    @Test
    void summaryCombinesItemsAndSubscriptions() {
        long wohnen = categoryId("Wohnen");
        long sparen = categoryId("Sparen & Investieren");

        item("""
                {"name":"Gehalt","amount":3000,"type":"INCOME"}""");
        item("""
                {"name":"Miete","amount":900,"type":"EXPENSE","categoryId":%d}""".formatted(wohnen));
        item("""
                {"name":"ETF-Sparplan","amount":600,"type":"EXPENSE","categoryId":%d}""".formatted(sparen));
        given().contentType(ContentType.JSON)
                .body("""
                        {"name":"Spotify","amount":120,"billingCycle":"YEARLY"}""")
                .post("/api/subscriptions").then().statusCode(201);

        JsonPath summary = given().get("/api/budget/summary").then()
                .statusCode(200)
                .body("totalIncome", equalTo(3000.0f))
                .body("subscriptionsMonthly", equalTo(10.0f))
                .body("totalExpenses", equalTo(1510.0f))
                .body("remaining", equalTo(1490.0f))
                .body("savingsRate", equalTo(20.0f))
                .extract().jsonPath();

        List<Map<String, Object>> categories = summary.getList("categories");
        Map<String, Object> abos = categories.getLast();
        assertEquals("Abos", abos.get("name"));
        Map<String, Object> rent = categories.stream().filter(c -> "Wohnen".equals(c.get("name"))).findFirst()
                .orElseThrow();
        assertEquals(900.0f, rent.get("amount"));
        assertEquals(59.6f, rent.get("share"));
    }

    @Test
    void categoryWithItemsCannotBeDeleted() {
        long id = given().contentType(ContentType.JSON)
                .body("""
                        {"name":"Haustier","color":"#ff8800","savings":false,"sortOrder":9}""")
                .post("/api/budget/categories").then().statusCode(201)
                .extract().jsonPath().getLong("id");
        long itemId = item("""
                {"name":"Futter","amount":40,"type":"EXPENSE","categoryId":%d}""".formatted(id));

        given().delete("/api/budget/categories/" + id).then().statusCode(409);
        given().delete("/api/budget/items/" + itemId).then().statusCode(204);
        given().delete("/api/budget/categories/" + id).then().statusCode(204);
    }

    @Test
    void duplicateCategoryNameIsRejected() {
        given().contentType(ContentType.JSON)
                .body("""
                        {"name":"wohnen","color":"#000000"}""")
                .post("/api/budget/categories").then().statusCode(409);
    }

    @Test
    void invalidColorIsRejected() {
        given().contentType(ContentType.JSON)
                .body("""
                        {"name":"Neu","color":"rot"}""")
                .post("/api/budget/categories").then().statusCode(400);
    }

    private static long categoryId(String name) {
        return given().get("/api/budget/categories").then().extract().jsonPath()
                .getLong("find { it.name == '" + name + "' }.id");
    }

    private static long item(String json) {
        return given().contentType(ContentType.JSON).body(json)
                .post("/api/budget/items").then().statusCode(201)
                .extract().jsonPath().getLong("id");
    }

    private static void assertEquals(Object expected, Object actual) {
        org.junit.jupiter.api.Assertions.assertEquals(expected, actual);
    }
}
