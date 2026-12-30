package de.fintrace.account;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;

import de.fintrace.budget.BudgetCategory;
import de.fintrace.budget.BudgetItem;
import de.fintrace.month.MonthBalance;
import de.fintrace.month.Reserve;
import de.fintrace.subscription.Subscription;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** Konten aus der Vorlage: 1 Main, 2 Rückstellungen, 3 Sparkonto, 4 Depot. */
@QuarkusTest
class AccountResourceTest {

    private static final String MAIN = account(1, "Main", "SPENDING", "\"receivesIncome\":true,\"directDebit\":true");
    private static final String RESERVES = account(2, "Rückstellungen", "RESERVES", "");
    private static final String SAVINGS = account(3, "Sparkonto", "REMAINDER", "");
    private static final String DEPOT = account(4, "Depot", "CONTRIBUTION", "\"marketValued\":true");

    @AfterEach
    void restoreTemplate() {
        QuarkusTransaction.requiringNew().run(() -> {
            MonthBalance.deleteAll();
            Reserve.deleteAll();
            BudgetItem.deleteAll();
            Subscription.deleteAll();
            BudgetCategory.update("accountId = null");
        });
        save(MAIN, RESERVES, SAVINGS, DEPOT).statusCode(200).body("id", contains(1, 2, 3, 4));
    }

    @Test
    void newInstallationsStartWithTheTemplate() {
        given().get("/api/accounts").then().statusCode(200)
                .body("name", contains("Main", "Rückstellungen", "Sparkonto", "Depot"))
                .body("rule", contains("SPENDING", "RESERVES", "REMAINDER", "CONTRIBUTION"))
                .body("receivesIncome", contains(true, false, false, false))
                .body("marketValued", contains(false, false, false, true));
    }

    @Test
    void accountsCanBeAddedRenamedSortedAndRemoved() {
        save(renamed(SAVINGS, "Sparkonto", "Main"), renamed(MAIN, "Main", "Sparkonto"), RESERVES, DEPOT,
                account(null, "Notgroschen", "TARGET_AMOUNT", "\"targetAmount\":3000"))
                .statusCode(200)
                .body("name", contains("Main", "Sparkonto", "Rückstellungen", "Depot", "Notgroschen"))
                .body("[0].id", equalTo(3))
                .body("[4].targetAmount", equalTo(3000.0f));
        save(MAIN, RESERVES, SAVINGS, DEPOT).statusCode(200).body("$", hasSize(4));
    }

    @Test
    void accountsWithBalancesAreDeactivatedInsteadOfDeleted() {
        balance("\"1\":500,\"2\":100,\"3\":400,\"4\":6000").statusCode(204);
        save(MAIN, RESERVES, SAVINGS).statusCode(409).body("message", containsString("„Depot“"));
        save(MAIN, RESERVES, SAVINGS, inactive(DEPOT)).statusCode(200);
        given().get("/api/balance-sheet").then().body("total", equalTo(7000.0f));
        // Wertpapiere bleiben liegen, für neue Stände wird das Konto nicht mehr gebraucht
        given().get("/api/months/2090-01").then().body("[0].target.'4'", equalTo(6000.0f));
        balance("\"1\":500,\"2\":100,\"3\":6400").statusCode(204);
        balance("\"1\":500,\"2\":100").statusCode(400).body("message", containsString("„Sparkonto“"));
        balance("\"1\":500,\"2\":-1,\"3\":0").statusCode(400).body("message", containsString("Minus"));
        balance("\"1\":-500,\"2\":1,\"3\":0,\"99\":0").statusCode(400);
    }

    @Test
    void moneyOnDeactivatedAccountsIsSpreadAgain() {
        balance("\"1\":0,\"2\":100,\"3\":400,\"4\":6000").statusCode(204);
        save(MAIN, inactive(RESERVES), SAVINGS, DEPOT).statusCode(200);
        given().get("/api/months/2090-01?count=2").then()
                .body("[0].start.'2'", equalTo(100.0f))
                .body("[0].target.'2'", equalTo(0.0f))
                .body("target.'3'", contains(500.0f, 500.0f))
                .body("[1].target.'2'", equalTo(null));
    }

    @Test
    void worksWithTwoAccounts() {
        save(MAIN, SAVINGS, inactive(RESERVES), inactive(DEPOT)).statusCode(200);
        long saving = given().get("/api/budget/categories").jsonPath().getLong("find { it.savings }.id");
        item("Gehalt", 2000, "INCOME", null);
        item("Miete", 300, "EXPENSE", null);
        // Ohne Konto für Einzahlungen bleibt Gespartes beim Rest
        item("Sparen", 500, "EXPENSE", saving);
        balance("\"1\":2100,\"3\":1000").statusCode(204);
        given().get("/api/months/2090-01?count=2").then()
                .body("target.'1'", contains(300.0f, 300.0f))
                .body("target.'3'", contains(2800.0f, 4500.0f))
                .body("shortfall", contains(0.0f, 0.0f));
        given().contentType(ContentType.JSON).body("""
                {"name":"Steuer","amount":100,"alreadySaved":0,"startMonth":"2090-01","monthly":true}""")
                .post("/api/reserves").then().statusCode(409);
    }

    @Test
    void worksWithSixAccountsAndAssignments() {
        String household = account(null, "Haushalt", "SPENDING", "\"directDebit\":true");
        String emergency = account(null, "Notgroschen", "TARGET_AMOUNT", "\"targetAmount\":3000");
        List<Integer> ids = save(MAIN, RESERVES, SAVINGS, DEPOT, household, emergency).statusCode(200)
                .extract().path("id");
        int home = ids.get(4);
        int food = given().get("/api/budget/categories").path("find { it.name == 'Lebensmittel' }.id");
        int saving = given().get("/api/budget/categories").path("find { it.savings }.id");
        assign(food, 4).statusCode(400);
        assign(food, home).statusCode(200).body("accountId", equalTo(home));
        item("Gehalt", 4000, "INCOME", null);
        item("Miete", 1000, "EXPENSE", null);
        item("Essen", 400, "EXPENSE", (long) food);
        item("ETF", 500, "EXPENSE", (long) saving);
        subscription("Netflix", 20, null);
        subscription("Strom", 50, home);
        given().contentType(ContentType.JSON).body("""
                {"name":"KV","amount":150,"alreadySaved":0,"startMonth":"2090-01","monthly":true,"debited":true,
                 "accountId":2}""").post("/api/reserves").then().statusCode(201);
        given().contentType(ContentType.JSON).body("""
                {"balances":{"1":4100,"2":0,"3":1000,"4":5000,"%d":100,"%d":2500},"distributed":false}"""
                .formatted(home, ids.get(5))).put("/api/months/2090-01/balance").then().statusCode(204);

        given().get("/api/months/2090-01?count=2").then()
                .body("target.'1'", contains(1020.0f, 1020.0f))
                .body("target.'2'", contains(150.0f, 150.0f))
                // 12.700 minus alles andere, danach 4.000 Gehalt minus 2.120
                .body("target.'3'", contains(2580.0f, 4460.0f))
                .body("target.'4'", contains(5500.0f, 6000.0f))
                .body("target.'" + home + "'", contains(450.0f, 450.0f))
                .body("target.'" + ids.get(5) + "'", contains(3000.0f, 3000.0f))
                .body("[1].plannedBefore", equalTo(1620.0f));

        // Eine Ausnahme nennt nur die Summe, sie wird im Verhältnis 1000 zu 400 verteilt
        given().contentType(ContentType.JSON).body("{\"income\":4000,\"investment\":500,\"spending\":700}")
                .put("/api/months/2090-02/amounts").then().statusCode(204);
        given().get("/api/months/2090-02").then()
                .body("[0].target.'1'", equalTo(520.0f))
                .body("[0].target.'" + home + "'", equalTo(250.0f))
                .body("[0].target.'3'", equalTo(5160.0f));
        given().delete("/api/months/2090-02/amounts").then().statusCode(204);

        save(MAIN, RESERVES, SAVINGS, DEPOT).statusCode(409)
                .body("message", containsString("„Haushalt“ ist noch zugeordnet: Lebensmittel, Strom"));
    }

    @Test
    void invalidCombinationsAreExplained() {
        String second = account(null, "Zweitkonto", "SPENDING", "\"receivesIncome\":true,\"directDebit\":true");
        rejected("das Gehalt bekommen, gerade sind es 2", MAIN, RESERVES, SAVINGS, DEPOT, second);
        rejected("das Gehalt bekommen, gerade sind es 0", inactive(MAIN), RESERVES, SAVINGS, DEPOT);
        rejected("den Rest bekommen, gerade sind es 0", MAIN, RESERVES, DEPOT);
        rejected("Konto für Ausgaben", MAIN.replace("SPENDING", "TARGET_AMOUNT").replace("{", "{\"targetAmount\":1,"),
                SAVINGS);
        rejected("abgebucht", MAIN.replace("\"directDebit\":true", "\"directDebit\":false"), SAVINGS);
        rejected("nur eingezahlt", MAIN.replace("\"receivesIncome\":true", "\"receivesIncome\":false"), SAVINGS,
                account(null, "Giro", "CONTRIBUTION", "\"receivesIncome\":true,\"directDebit\":true"));
        rejected("Zielbetrag", MAIN, SAVINGS, account(null, "Notgroschen", "TARGET_AMOUNT", ""));
        rejected("schwanken", MAIN, SAVINGS, DEPOT, account(null, "Depot 2", "CONTRIBUTION", "\"marketValued\":true"));
        rejected("doppelt", MAIN, SAVINGS, account(null, "main ", "SPENDING", ""));

        given().contentType(ContentType.JSON).body("""
                {"name":"Steuer","amount":100,"alreadySaved":0,"startMonth":"2090-01","monthly":true}""")
                .post("/api/reserves").then().statusCode(201);
        rejected("Rückstellungen", MAIN, SAVINGS, DEPOT, inactive(RESERVES));
        save(MAIN, RESERVES, SAVINGS, DEPOT, account(999, "X", "SPENDING", "")).statusCode(404);
        given().get("/api/accounts").then().body("$", hasSize(4));
    }

    private static void rejected(String message, String... accounts) {
        save(accounts).statusCode(400).body("message", containsString(message));
    }

    private static ValidatableResponse save(String... accounts) {
        return given().contentType(ContentType.JSON).body("[" + String.join(",", accounts) + "]")
                .put("/api/accounts").then();
    }

    private static String account(Integer id, String name, String rule, String extra) {
        List<String> fields = new ArrayList<>(Stream.of("\"id\":" + id, "\"name\":\"" + name + "\"",
                "\"color\":\"#257de0\"", "\"active\":true", "\"rule\":\"" + rule + "\"").toList());
        if (!extra.isEmpty()) {
            fields.add(extra);
        }
        for (String flag : List.of("receivesIncome", "directDebit", "marketValued")) {
            if (!extra.contains(flag)) {
                fields.add("\"" + flag + "\":false");
            }
        }
        return "{" + String.join(",", fields) + "}";
    }

    private static String inactive(String account) {
        return account.replace("\"active\":true", "\"active\":false");
    }

    private static String renamed(String account, String from, String to) {
        return account.replace("\"name\":\"" + from + "\"", "\"name\":\"" + to + "\"");
    }

    private static ValidatableResponse balance(String balances) {
        return given().contentType(ContentType.JSON).body("{\"balances\":{" + balances + "},\"distributed\":true}")
                .put("/api/months/2090-01/balance").then();
    }

    private static ValidatableResponse assign(int category, int account) {
        return given().contentType(ContentType.JSON).body("""
                {"name":"Lebensmittel","color":"#f47230","savings":false,"sortOrder":2,"accountId":%d}"""
                .formatted(account)).put("/api/budget/categories/" + category).then();
    }

    private static void subscription(String name, int amount, Integer account) {
        given().contentType(ContentType.JSON).body("""
                {"name":"%s","amount":%d,"billingCycle":"MONTHLY","startDate":"2090-01-10","accountId":%d}"""
                .formatted(name, amount, account)).post("/api/subscriptions").then().statusCode(201);
    }

    private static void item(String name, int amount, String type, Long category) {
        given().contentType(ContentType.JSON).body("""
                {"name":"%s","amount":%d,"type":"%s","categoryId":%d}""".formatted(name, amount, type, category))
                .post("/api/budget/items").then().statusCode(201);
    }
}
