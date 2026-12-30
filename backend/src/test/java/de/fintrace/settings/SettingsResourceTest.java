package de.fintrace.settings;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

@QuarkusTest
class SettingsResourceTest {

    private static final String JSON = """
            {"debitReminder":%s,"debitDaysBefore":%d,"balanceReminder":true,"balanceDaysBefore":0,"reminderHour":9,\
            "planningDay":20,"dueSoonDays":14,"staleMonths":6,\
            "timeZone":"Europe/Berlin","locale":"de-DE","currency":"EUR"}""";

    @Test
    void startsWithDefaultsAndSavesChanges() {
        String defaults = JSON.formatted(true, 1);
        given().get("/api/settings").then().statusCode(200)
                .body("debitReminder", equalTo(true)).body("debitDaysBefore", equalTo(1))
                .body("balanceDaysBefore", equalTo(0)).body("planningDay", equalTo(20));
        try {
            put(JSON.formatted(false, 3), 204);
            given().get("/api/settings").then().body("debitReminder", equalTo(false)).body("debitDaysBefore", equalTo(3));
        } finally {
            put(defaults, 204);
        }
    }

    @Test
    void rejectsInvalidValues() {
        put(JSON.formatted(true, 99), 400);
        put("{}", 400);
        String valid = JSON.formatted(true, 1);
        put(valid.replace("Europe/Berlin", "Europe/Entenhausen"), 400);
        put(valid.replace("de-DE", "xx-XX"), 400);
        put(valid.replace("EUR", "XYZ"), 400);
    }

    @Test
    void testMessageNeedsNtfy() {
        given().get("/api/notifications").then().statusCode(200).body("enabled", equalTo(false));
        given().contentType(ContentType.JSON).post("/api/notifications/test").then().statusCode(409);
    }

    private static void put(String body, int status) {
        given().contentType(ContentType.JSON).body(body).put("/api/settings").then().statusCode(status);
    }
}
