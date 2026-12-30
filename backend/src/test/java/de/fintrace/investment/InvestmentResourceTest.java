package de.fintrace.investment;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

@QuarkusTest
class InvestmentResourceTest {

    private static final String PLAN = """
            {"name":"%s","initialCapital":1000,"inflationRate":2,
             "allocations":[{"isin":"IE00B4L5Y983","weight":80},{"isin":"ie00bkm4gz66","weight":20}],
             "phases":[{"monthlyAmount":500,"years":10},{"monthlyAmount":1000,"years":10}]}""";

    @Test
    void listsTheEtfCatalog() {
        given().get("/api/etfs").then()
                .statusCode(200)
                .body("isin", hasItem("IE00B4L5Y983"))
                .body("find { it.isin == 'IE00B5BMR087' }.ter", equalTo(0.07f));
    }

    @Test
    void ownEtfsCanBeUsedChangedAndRemoved() {
        String etf = """
                {"isin":"%s","name":"Eigener","index":"Test","assetClass":"Aktien","ter":0.5,"expectedReturn":%s,
                 "volatility":10}""";
        given().contentType(ContentType.JSON).body(etf.formatted("XX", 5)).post("/api/etfs").then().statusCode(400);
        given().contentType(ContentType.JSON).body(etf.formatted("xx0000000001", 5)).post("/api/etfs").then()
                .statusCode(201).body("isin", equalTo("XX0000000001"));
        given().contentType(ContentType.JSON).body(etf.formatted("XX0000000001", 5)).post("/api/etfs").then()
                .statusCode(409);
        given().contentType(ContentType.JSON).body(etf.formatted("XX0000000001", 6)).put("/api/etfs/XX0000000001")
                .then().statusCode(200).body("expectedReturn", equalTo(6.0f));

        long plan = given().contentType(ContentType.JSON).body("""
                {"name":"Mit eigenem ETF","allocations":[{"isin":"XX0000000001","weight":100}],
                 "phases":[{"monthlyAmount":100,"years":1}]}""")
                .post("/api/investment-plans").then().statusCode(201).extract().jsonPath().getLong("id");
        given().get("/api/investment-plans/" + plan + "/simulation").then().body("expectedReturn", equalTo(5.5f));
        given().delete("/api/etfs/XX0000000001").then().statusCode(409)
                .body("message", org.hamcrest.Matchers.containsString("Mit eigenem ETF"));
        given().delete("/api/investment-plans/" + plan).then().statusCode(204);
        given().delete("/api/etfs/XX0000000001").then().statusCode(204);
        given().delete("/api/etfs/XX0000000001").then().statusCode(404);
    }

    @Test
    void simulatesAnUnsavedPlan() {
        given().contentType(ContentType.JSON).body(PLAN.formatted("egal"))
                .post("/api/simulations").then()
                .statusCode(200)
                .body("totalYears", equalTo(20))
                .body("points", hasSize(21))
                .body("totalDeposits", equalTo(181000.0f))
                .body("phaseBoundaries", equalTo(java.util.List.of(10)))
                .body("finalExpected", greaterThan(181000.0f));
    }

    @Test
    void rejectsWrongWeights() {
        given().contentType(ContentType.JSON)
                .body("""
                        {"allocations":[{"isin":"IE00B4L5Y983","weight":50}],
                         "phases":[{"monthlyAmount":100,"years":5}]}""")
                .post("/api/simulations").then()
                .statusCode(400)
                .body("message", org.hamcrest.Matchers.containsString("100 %"));
    }

    @Test
    void rejectsEmptyPhases() {
        given().contentType(ContentType.JSON)
                .body("""
                        {"allocations":[{"isin":"IE00B4L5Y983","weight":100}],"phases":[]}""")
                .post("/api/simulations").then()
                .statusCode(400);
    }

    @Test
    void planCrud() {
        long id = given().contentType(ContentType.JSON).body(PLAN.formatted("Altersvorsorge"))
                .post("/api/investment-plans").then()
                .statusCode(201)
                .body("allocations[1].isin", equalTo("IE00BKM4GZ66"))
                .extract().jsonPath().getLong("id");

        given().get("/api/investment-plans/" + id).then()
                .statusCode(200)
                .body("name", equalTo("Altersvorsorge"))
                .body("phases", hasSize(2))
                .body("phases[1].monthlyAmount", equalTo(1000.0f));

        given().get("/api/investment-plans/" + id + "/simulation").then()
                .statusCode(200)
                .body("totalYears", equalTo(20));

        given().contentType(ContentType.JSON).body(PLAN.formatted("Umbenannt"))
                .put("/api/investment-plans/" + id).then()
                .statusCode(200)
                .body("name", equalTo("Umbenannt"));

        given().delete("/api/investment-plans/" + id).then().statusCode(204);
        given().get("/api/investment-plans/" + id).then().statusCode(404);
    }
}
