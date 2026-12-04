package de.fintrace.subscription;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.notNullValue;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class SubscriptionResourceTest {

    @AfterEach
    void cleanUp() {
        given().get("/api/subscriptions").then().extract().jsonPath().getList("id", Long.class)
                .forEach(id -> given().delete("/api/subscriptions/" + id).then().statusCode(204));
    }

    @Test
    void crudAndSummary() {
        long netflix = create("""
                {"name":"Netflix","amount":13.99,"billingCycle":"MONTHLY","category":"Streaming"}""");
        create("""
                {"name":"Amazon Prime","amount":89.90,"billingCycle":"YEARLY","category":"Streaming"}""");
        create("""
                {"name":"Gym","amount":30,"billingCycle":"MONTHLY","category":"Sport","active":false}""");

        given().get("/api/subscriptions/summary").then()
                .statusCode(200)
                .body("activeCount", equalTo(2))
                .body("totalCount", equalTo(3))
                // 13.99 + 89.90 / 12 = 13.99 + 7.49
                .body("monthlyTotal", equalTo(21.48f))
                .body("yearlyTotal", equalTo(257.78f))
                .body("mostExpensive.name", equalTo("Netflix"))
                .body("categories[0].category", equalTo("Streaming"))
                .body("categories[0].count", equalTo(2));

        given().contentType(ContentType.JSON)
                .body("""
                        {"name":"Netflix","amount":19.99,"billingCycle":"MONTHLY","category":"Streaming"}""")
                .put("/api/subscriptions/" + netflix)
                .then().statusCode(200)
                .body("yearlyCost", equalTo(239.88f));

        given().get("/api/subscriptions").then()
                .statusCode(200)
                .body("name", hasItem("Gym"));
    }

    @Test
    void validationAndNotFound() {
        given().contentType(ContentType.JSON)
                .body("""
                        {"name":"","amount":-1,"billingCycle":"MONTHLY"}""")
                .post("/api/subscriptions")
                .then().statusCode(400);

        given().delete("/api/subscriptions/999999").then()
                .statusCode(404)
                .body("message", notNullValue());
    }

    private static long create(String json) {
        return given().contentType(ContentType.JSON).body(json)
                .post("/api/subscriptions")
                .then().statusCode(201)
                .extract().jsonPath().getLong("id");
    }
}
