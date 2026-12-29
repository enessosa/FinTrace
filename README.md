# FinTrace

Persönliche **Finanz-Planung** im GitHub-Look: Monate und Rückstellungen planen, Monatsbudget festlegen,
ETF-Sparpläne simulieren und Abos im Blick behalten. FinTrace ist ein **Planungswerkzeug** – ein Import von Bankdaten ist bewusst *out of scope*.

- **Frontend:** React 19 + TypeScript + Vite, UI mit [Primer React](https://primer.style/react) (GitHubs Design-System), Diagramme mit Recharts
- **Backend:** Quarkus 4 (Java 25), REST + Jackson, Hibernate ORM Panache, Flyway, PostgreSQL
- **Betrieb:** Docker-Images auf `ghcr.io`, Deployment per Self-hosted GitHub Actions Runner auf dem Heimserver

---

## 1. Planung

### 1.1 Ziele

| # | Sicht | Zweck |
|---|-------|-------|
| 1 | **Übersicht** | Dashboard: Einnahmen, geplante Ausgaben, frei verfügbarer Rest, Abo-Kosten, Sparplan-Prognose auf einen Blick |
| 2 | **Monatsbudget** | Einnahmen und geplante Ausgaben je Kategorie eintragen; Visualisierung als Donut- und Balkendiagramm |
| 3 | **Sparplan** | ETFs aus einer Liste bekannter ETFs auswählen und gewichten, monatliche Raten in **Phasen** planen (z. B. 10 Jahre 500 €, dann 10 Jahre 1.000 €) und die Entwicklung simulieren |
| 4 | **Monatsplan** | Pro Monat planen und abhaken, Rückstellungen anlegen, Prognose je Konto (Main, Rückstellungen, Sparkonto, Depot) |
| 5 | **Abos** | Alle Abos mit beliebigem Abrechnungszyklus (wöchentlich … jährlich) erfassen und die Gesamtkosten pro Monat/Jahr sehen |

**Nicht-Ziele:** Bank-Import, Mehrbenutzer/Login, Steuerberechnung (Abgeltungssteuer, Vorabpauschale), Echtzeit-Kurse.

### 1.2 Sicht „Monatsbudget“

- **Kategorien** (anlegbar, mit Farbe), vorbelegt: Wohnen, Lebensmittel, Mobilität, Versicherungen, Freizeit, Sparen & Investieren, Sonstiges.
- **Posten**: Name, Betrag pro Monat, Typ (`INCOME` / `EXPENSE`), Kategorie (nur bei Ausgaben), Notiz.
- **Zusammenfassung** (Backend berechnet):
  - Summe Einnahmen, Summe Ausgaben, verbleibender Rest, Sparquote
  - Summe je Kategorie inkl. Anteil in %
  - Die Abo-Kosten aus dem Abo-Tracker fließen als eigene, virtuelle Kategorie **„Abos“** ein (normiert auf Monat), damit der Plan vollständig ist.
- **Visualisierung**: Donut (Anteile der Kategorien), Balken je Kategorie, Fortschrittsbalken „verplant vs. Einnahmen“.

### 1.3 Sicht „Sparplan“ (ETF-Simulation)

**ETF-Katalog** (fest im Backend hinterlegt, `GET /api/etfs`): bekannte, breit gestreute UCITS-ETFs mit
ISIN, TER sowie *angenommener* langfristiger Rendite und Volatilität p. a. Die Werte sind grobe
historische Richtwerte und **keine Prognose**.

| ETF | ISIN | TER | Rendite-Annahme | Volatilität |
|-----|------|-----|-----------------|-------------|
| iShares Core MSCI World | IE00B4L5Y983 | 0,20 % | 7,0 % | 15 % |
| Vanguard FTSE All-World (Acc) | IE00BK5BQT80 | 0,22 % | 7,0 % | 15 % |
| SPDR MSCI ACWI IMI | IE00B3YLTY66 | 0,17 % | 7,0 % | 15 % |
| iShares Core S&P 500 | IE00B5BMR087 | 0,07 % | 7,5 % | 16 % |
| iShares Nasdaq 100 | IE00B53SZB19 | 0,33 % | 8,5 % | 22 % |
| iShares Core MSCI EM IMI | IE00BKM4GZ66 | 0,18 % | 6,5 % | 20 % |
| iShares MSCI World Small Cap | IE00BF4RFH31 | 0,35 % | 7,5 % | 19 % |
| iShares STOXX Europe 600 | DE0002635307 | 0,20 % | 6,0 % | 17 % |
| iShares Core DAX | DE0005933931 | 0,16 % | 6,5 % | 20 % |
| iShares Core Global Aggregate Bond EUR Hedged | IE00BDBRDM35 | 0,10 % | 2,5 % | 5 % |
| Xtrackers II EUR Overnight Rate Swap (Geldmarkt) | LU0290358497 | 0,10 % | 2,0 % | 0,5 % |

**Plan** (speicherbar, mehrere Pläne möglich):

- Name, Startkapital, Inflationsannahme p. a.
- **Allokation**: Liste aus (ISIN, Gewicht in %) – Summe muss 100 % ergeben
- **Phasen**: geordnete Liste aus (monatliche Rate, Dauer in Jahren). Beispiel:
  `500 € × 10 J. → 1.000 € × 10 J. → 0 € × 5 J.` (Entnahme-/Ruhephasen sind mit 0 € möglich). Gesamtdauer max. 60 Jahre.

**Simulation** (`POST /api/simulations`, Backend):

1. Portfolio-Rendite μ = Σ wᵢ · (rᵢ − TERᵢ), Portfolio-Volatilität σ = Σ wᵢ · σᵢ
   (konservativ: Korrelation 1 angenommen).
2. **Erwarteter Verlauf**: monatliche Verzinsung mit (1+μ)^(1/12) − 1, Einzahlung jeweils zu Monatsbeginn.
3. **Bandbreite (Monte Carlo)**: 1.000 Pfade, monatliche Log-Renditen ~ N(ln(1+μ)/12, σ/√12),
   fester Seed → bei gleichen Eingaben identisches Ergebnis (kein „Zittern“ beim Schieben der Regler).
   Ausgabe: 10 %-, 50 %- und 90 %-Perzentil pro Jahr.
4. Pro Jahr: eingezahlte Summe, erwarteter Wert, P10/P50/P90, inflationsbereinigter erwarteter Wert.
5. Kennzahlen: Endwert, Summe Einzahlungen, Gewinn, inflationsbereinigter Endwert.

**UI**: Phasen-Editor mit Reglern (Rate, Dauer) – jede Änderung simuliert sofort neu (debounced);
Flächendiagramm mit P10–P90-Band, erwartetem Verlauf und Einzahlungslinie; Phasen-Grenzen als Markierung.

### 1.4 Sicht „Abos“

- **Abo**: Name, Betrag, Zyklus (`WEEKLY`, `MONTHLY`, `QUARTERLY`, `SEMI_ANNUAL`, `YEARLY`),
  Kategorie (Freitext, z. B. Streaming, Software, Fitness), Startdatum (optional), aktiv/pausiert, Notiz.
- Normierung: Monatskosten = Betrag × (Zahlungen pro Jahr) / 12 (wöchentlich = 52 Zahlungen/Jahr).
- **Zusammenfassung**: Anzahl aktiver Abos, Kosten pro Monat / pro Jahr, Kosten je Kategorie, teuerstes Abo.
- Tabelle im GitHub-Stil mit Filter (aktiv/alle) und Sortierung nach Kosten.

### 1.4a Sicht „Monatsplan“

Leitfrage: **Wie viel muss auf welchem Konto sein?** Zuerst steht der Soll-Stand je Konto, daneben was da ist und was fehlt.
Was vom Gehalt wohin geht, ergibt sich daraus.

Vier Konten: **Main** (Gehalt, Abos, laufende Ausgaben), **Rückstellungen** (größere Kosten, die sicher kommen),
**Sparkonto** (Urlaub, Handy …) und **Depot** (langfristig).

```
Gehalt + weitere Einnahmen − Anlage − Rückstellungen = Rest zum Ausgeben oder Sparen
Soll Main = Abos + feste Ausgaben + Posten des Monats + freies Ausgeben
Soll Rückstellungen = alles, was bis zu diesem Monat zurückgelegt sein muss
Es fehlt = Soll − Kontostand (mindestens 0)
Übrig = Stand Main + Rest − Soll Main − Sparkonto
```

- **Bestandsaufnahme**: Stände der vier Konten am Anfang oder Ende eines Monats (Ende = Anfang des Folgemonats),
  so wie sie auf den Konten stehen. Dazu gehört, ob das Gehalt noch nicht da, da oder schon verteilt ist – verteiltes
  Gehalt zählt samt Anlage und Sparbetrag nicht noch einmal. Am Monatsende zeigt der Plan, ob es für den nächsten Monat reicht. Auf Rückstellungen wird nur überwiesen, was bis zum Soll fehlt.
  Folgemonate rechnen mit dem erwarteten Endstand weiter (höchstens 60 Monate), bis eine neue Bestandsaufnahme kommt.
  Ohne Bestandsaufnahme rechnet jeder Monat für sich.
- Das **Gehalt** kommt am Monatsende und ist das Geld für den Folgemonat: Im Plan für Januar steht das Gehalt von Ende Dezember.
- **Gehalt, Anlage, Sparbetrag, freies Ausgeben** gelten ab einem Monat oder nur für einen Monat. Ohne Eingabe: Einnahmen aus dem
  Monatsbudget, 500 € Anlage, sonst 0 €.
- **Posten**: einmalige Einnahme oder Ausgabe in einem Monat, optional mit genauem Datum, abhakbar.
- **Rückstellung**: Betrag und Fälligkeitsmonat (optional Datum). Der fehlende Betrag wird gleichmäßig auf die Monate
  vom Start bis einschließlich Fälligkeitsmonat verteilt. Bis sie als bezahlt markiert ist, bleibt überfälliges Geld im Soll-Stand.
- **Abos** zählen in dem Monat, in dem sie laut Startdatum abgebucht werden, ohne Startdatum mit dem Monatsdurchschnitt.
- **Prognose**: sechs Monate Soll-Stände, als Säulen (Main, Rückstellungen) und als Tabelle (alle Konten).
- **Feste Ausgaben** kommen aus dem Monatsbudget. Spar-Kategorien zählen nicht mit, weil Anlage und Sparen schon
  in der Rechnung stehen. Änderungen an Budget und Abos wirken auch auf vergangene Monate.

### 1.5 REST-API

| Methode | Pfad | Beschreibung |
|---------|------|--------------|
| GET/POST | `/api/budget/categories` | Kategorien lesen/anlegen |
| PUT/DELETE | `/api/budget/categories/{id}` | Kategorie ändern/löschen (nur ohne Posten) |
| GET/POST | `/api/budget/items` | Budget-Posten |
| PUT/DELETE | `/api/budget/items/{id}` | |
| GET | `/api/budget/summary` | Summen, Kategorien, Abo-Anteil |
| GET/POST | `/api/subscriptions` | Abos |
| PUT/DELETE | `/api/subscriptions/{id}` | |
| GET | `/api/subscriptions/summary` | Gesamtkosten |
| GET | `/api/months/{JJJJ-MM}?count=6` | Monatsplan und Prognose ab diesem Monat |
| PUT | `/api/months/{JJJJ-MM}/amounts` | Gehalt, Anlage, Sparbetrag, freies Ausgeben |
| PUT/DELETE | `/api/months/{JJJJ-MM}/balance` | Bestandsaufnahme zu Monatsbeginn |
| POST | `/api/month-entries` | Einzelner Posten |
| PUT/DELETE | `/api/month-entries/{id}` | |
| GET/POST | `/api/reserves` | Rückstellungen |
| PUT/DELETE | `/api/reserves/{id}` | |
| GET | `/api/etfs` | ETF-Katalog |
| GET/POST | `/api/investment-plans` | Sparpläne |
| GET/PUT/DELETE | `/api/investment-plans/{id}` | |
| POST | `/api/simulations` | Simulation eines (ungespeicherten) Plans |
| GET | `/q/health`, `/q/openapi`, `/q/swagger-ui` | Betrieb / Doku |

Geldbeträge sind im Backend `BigDecimal` (2 Nachkommastellen), Simulationswerte `double` (gerundet auf Cent).

### 1.6 Datenmodell (PostgreSQL, Flyway)

```
budget_category (id, name, color, sort_order)
budget_item     (id, name, amount, type, category_id → budget_category, note)
subscription    (id, name, amount, billing_cycle, category, start_date, active, note)
month_amounts   (id, month, onward, income, investment, savings, spending)
month_balance   (id, month, main, reserves, savings, depot, salary)
month_entry     (id, name, amount, type, month, due_date, done)
reserve         (id, name, amount, already_saved, start_month, due_month, due_date, paid_on)
investment_plan (id, name, initial_capital, inflation_rate, allocations JSONB, phases JSONB, created_at, updated_at)
```

### 1.7 Architektur

```
Browser ──► nginx (Frontend-Container, :80)
              ├── /          → statisches React-Build (SPA)
              └── /api/*     → Quarkus-Backend (:8080) ──► PostgreSQL
```

```
FinTrace/
├── backend/            Quarkus (budget/, month/, subscription/, investment/ Pakete)
├── frontend/           React + Vite + Primer
├── deploy/             compose.yaml + .env-Vorlage + Runner-Setup für den Heimserver
├── docker-compose.yml  Lokaler Start aus den Quellen
└── .github/workflows/  CI + Release/Deploy
```

### 1.8 CI/CD

- **`ci.yml`** – bei jedem Push/PR: Backend `./mvnw verify` (Tests mit Postgres via Dev Services),
  Frontend `npm ci → lint → typecheck → test → build`. Wird auch vom Release-Workflow aufgerufen.
- **`release.yml`** – bei jedem **Tag `v*`** (z. B. `v0.1.0`):
  1. CI läuft
  2. Images `ghcr.io/enessosa/fintrace-backend` und `ghcr.io/enessosa/fintrace-frontend` werden mit Tag `0.1.0` und `latest` gebaut und gepusht
  3. Job auf dem **Self-hosted Runner** (`[self-hosted, optiplex, fintrace]`) sichert die Datenbank (`pg_dump`),
     zieht die neuen Images in `/srv/fintrace` und startet per `docker compose up -d` neu, danach Health-Check.
- Pull Requests laufen nie auf dem Self-hosted Runner.

### 1.9 Umsetzungsschritte

1. Gerüst: Quarkus-Projekt, Vite-Projekt, Docker, Compose, Workflows
2. Backend: Entities + Migrationen, REST-Ressourcen, Simulation, Tests
3. Frontend: Layout im GitHub-Stil, API-Client, vier Sichten, Diagramme, Tests
4. Deployment: Runner + `/srv/fintrace` auf dem Heimserver, erstes Release `v0.1.0`

### 1.10 Ideen für später

- Steuern (Sparerpauschbetrag, Teilfreistellung), Entnahmephase mit monatlicher Entnahme
- Eigene ETFs/Renditeannahmen anlegen, Rebalancing, Korrelationen
- Mehrere Budget-Szenarien vergleichen, Export als CSV/PDF
- Dark Mode umschaltbar (Primer-Themes sind bereits eingebunden)

---

## 2. Entwicklung

Voraussetzungen: JDK 25, Node 22, Docker.

```bash
# Backend (startet Postgres automatisch über Quarkus Dev Services)
cd backend && ./mvnw quarkus:dev          # http://localhost:8080, Swagger: /q/swagger-ui

# Frontend (Proxy /api → :8080)
cd frontend && npm install && npm run dev # http://localhost:5173

# Alles in Docker aus den Quellen
docker compose up --build                 # http://localhost:8590
```

Checks:

```bash
cd backend  && ./mvnw verify
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
```

## 3. Release & Deployment

```bash
git tag v0.1.0 && git push origin v0.1.0
```

Der Workflow `release.yml` baut die Images, pusht sie nach `ghcr.io` und aktualisiert die Container
auf dem Heimserver. Einmalige Einrichtung des Runners: siehe [`deploy/README.md`](deploy/README.md).

> **Hinweis:** Alle Simulationen beruhen auf vereinfachten Annahmen und sind keine Anlageberatung.
