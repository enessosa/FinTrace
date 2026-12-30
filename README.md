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
| 1 | **Übersicht** | Was ansteht (Umbuchungen, fällige Rückstellungen, fehlende Kontostände, alte Marktpreise), Reinvermögen, Soll je Konto, Prognose für 1 Jahr, Monatsbudget |
| 2 | **Monatsbudget** | Einnahmen und geplante Ausgaben je Kategorie eintragen; Visualisierung als Donut- und Balkendiagramm |
| 3 | **Sparplan** | ETFs aus einer Liste bekannter ETFs auswählen und gewichten, monatliche Raten in **Phasen** planen (z. B. 10 Jahre 500 €, dann 10 Jahre 1.000 €) und die Entwicklung simulieren |
| 4 | **Monatsplan** | Soll-Stand je Konto am Monatsanfang, Rückstellungen, Prognose über alle Konten |
| 5 | **Abos** | Alle Abos mit beliebigem Abrechnungszyklus (wöchentlich … jährlich) erfassen und die Gesamtkosten pro Monat/Jahr sehen |
| 6 | **Wertaufnahme** | Sachwerte und Schulden erfassen, Bilanz mit Reinvermögen |
| 7 | **Einstellungen** (Zahnrad) | Konten und ihre Regeln, Benachrichtigungen, Planung, Region, Hell/Dunkel |

**Nicht-Ziele:** Bank-Import, Mehrbenutzer/Login, Steuerberechnung (Abgeltungssteuer, Vorabpauschale), Echtzeit-Kurse.

### 1.2 Sicht „Monatsbudget“

- **Kategorien** (anlegbar, mit Farbe), vorbelegt: Wohnen, Lebensmittel, Mobilität, Versicherungen, Freizeit, Sparen & Investieren, Sonstiges.
- **Posten**: Name, Betrag pro Monat, Typ (`INCOME` / `EXPENSE`), Kategorie (nur bei Ausgaben), Notiz.
- **Zusammenfassung** (Backend berechnet):
  - Summe Einnahmen, Summe Ausgaben, verbleibender Rest, Sparquote
  - Summe je Kategorie inkl. Anteil in %
  - Die Abo-Kosten aus dem Abo-Tracker fließen als eigene, virtuelle Kategorie **„Abos“** ein (normiert auf Monat), damit der Plan vollständig ist.
  - Ebenso automatisch zählen die **festen Rücklagen**.
- Das Monatsbudget ist der **allgemeine Plan** für jeden Monat, der Monatsplan (1.4a) der für einen konkreten Monat.
- **Visualisierung**: Donut (Anteile der Kategorien), Balken je Kategorie, Fortschrittsbalken „verplant vs. Einnahmen“.

### 1.3 Sicht „Sparplan“ (ETF-Simulation)

**ETF-Katalog** (`GET /api/etfs`, eigene ETFs und Annahmen sind möglich), vorbelegt mit bekannten, breit gestreuten UCITS-ETFs mit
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

Leitfrage: **Wie viel soll am Monatsanfang auf welchem Konto sein?** Der Code kennt nur Regeln. Welche Konten es gibt,
wie sie heißen und welche Regel gilt, steht in der Datenbank und wird in den Einstellungen gepflegt. Eine neue Installation
startet mit einer Vorlage aus vier Konten.

| Regel | Soll am Monatsanfang | In der Vorlage |
|---|---|---|
| `SPENDING` | Abos und Ausgaben aus dem Monatsbudget (ohne Spar-Kategorien) | Main |
| `RESERVES` | was alle Rückstellungen brauchen | Rückstellungen |
| `CONTRIBUTION` | Stand + Spar-Kategorien aus dem Monatsbudget | Depot |
| `TARGET_AMOUNT` | fester Zielbetrag, z. B. ein Notgroschen | – |
| `REMAINDER` | alles, was die anderen Konten nicht brauchen | Sparkonto |

Dazu drei Eigenschaften: Hier kommt das **Gehalt** an, von hier kann **abgebucht** werden, der **Wert schwankt** (zählt nicht
zu „Ausgegeben“ und wächst mit dem Sparplan). Genau ein aktives Konto bekommt das Gehalt, genau eines den Rest, höchstens
eines schwankt. Abos, Kategorien und Rückstellungen lassen sich einem Konto zuordnen, sonst gilt das erste mit passender
Regel. Regeln gelten für alle Monate, auch für vergangene. Reicht das Geld nicht, bleiben alle Soll-Stände stehen und der
Plan nennt den Fehlbetrag. Konten mit Bestandsaufnahmen werden stillgelegt statt gelöscht: Ihr Geld wird neu verteilt,
Wertpapiere bleiben liegen.

Ablauf: Am Monatsende kommt das Gehalt. Kontostände eintragen, dazu der Haken, ob das Gehalt schon verteilt ist.
Ohne Haken zeigt der Plan, was nach dem Verteilen auf jedem Konto sein soll, mit Haken nur nötige Korrekturen.

- **Rückstellungen**: Ein Posten mit Fälligkeit wird
  gleichmäßig bis einschließlich Fälligkeitsmonat angespart. Eine feste Rücklage wird entweder jeden Monat abgebucht
  oder sammelt sich an. Liegt mehr auf dem Konto, geht der Überschuss an das Konto für den Rest.
- **Erinnerung**: Kann vom Konto einer Rückstellung nicht direkt abgebucht werden, muss das Geld vorher aufs
  Gehaltskonto. Vor einer Abbuchung
  (Abbuchungstag einer festen Rücklage oder genaues Fälligkeitsdatum) kommt deshalb eine Nachricht über
  [ntfy](https://ntfy.sh), den Betrag zu überweisen, und die Übersicht zeigt es unter „Zu tun“.
  Einrichtung von ntfy: `deploy/.env.example`, alles Weitere unter Einstellungen (1.4c).
- **Gehalt, Anlage, Ausgaben** kommen aus dem Monatsbudget und lassen sich für einen einzelnen Monat ändern.
  Bei mehreren Konten wird die geänderte Summe im Verhältnis des Monatsbudgets verteilt.
- **Ausgegeben** wird nicht einzeln erfasst, sondern ergibt sich aus zwei aufeinanderfolgenden Bestandsaufnahmen
  (ohne schwankende Konten).
- **Prognose**: erwartete Kontostände für 6 Monate, 1, 3 oder 5 Jahre als Liniendiagramm und Tabelle, mit Gesamtvermögen, ab der letzten Bestandsaufnahme
  (höchstens 60 Monate).
- **Erwarteter Wert** eines schwankenden Kontos: eingetragener Stand plus Einzahlungen aus dem Monatsbudget, verzinst mit der erwarteten Rendite des
  zuletzt angelegten Sparplans. Dessen Raten und Phasen zählen hier nicht. Ohne Sparplan nur die Einzahlungen.
- Abos zählen in dem Monat, in dem sie laut Startdatum abgebucht werden, ohne Startdatum mit dem Monatsdurchschnitt.

### 1.4b Sicht „Wertaufnahme“

- **Sachwerte** in zwei Gruppen, „Verkauf möglich“ und „Verkauf nie“: Kaufpreis (optional), Marktpreis, Stand vom, Notiz.
  Nach sechs Monaten erscheint „Wert prüfen“. **Schulden** haben nur den offenen Betrag.
- **Bilanz**: Konten (letzte Bestandsaufnahme) + Sachwerte = Schulden + Rückstellungen (Bedarf) + **Reinvermögen**.
- **Davon verfügbar** = Reinvermögen ohne „Verkauf nie“.

### 1.4c Sicht „Einstellungen“

- **Konten** (1.4a): anlegen, umbenennen, sortieren, Farbe, Regel, stilllegen. Gespeichert wird die ganze Liste auf einmal,
  weil die Regeln nur zusammen gültig sind.
- **Region**: Währung (ohne Umrechnung), Zahlen- und Datumsformat, Zeitzone.
- **Benachrichtigungen** über ntfy: vor Abbuchungen (Standard: 1 Tag) und am Monatsende, wenn die Kontostände für den
  nächsten Monat noch fehlen (Standard: letzter Tag), dazu Uhrzeit und Testnachricht. Geprüft wird stündlich von der
  eingestellten Uhrzeit bis 21 Uhr, jede Erinnerung kommt einmal; ein fehlgeschlagener Versand wird wiederholt.
- **Planung**: Tag, ab dem der nächste Monat geplant wird, Vorlauf für „Zu tun“, Alter von Marktpreisen.
- **Hell/Dunkel** liegt im Browser und gilt pro Gerät, alles andere in der Datenbank.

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
| PUT/DELETE | `/api/months/{JJJJ-MM}/amounts` | Ausnahme für einen Monat: Gehalt, Anlage, Ausgaben |
| PUT/DELETE | `/api/months/{JJJJ-MM}/balance` | Bestandsaufnahme zu Monatsbeginn |
| GET/POST | `/api/reserves` | Rückstellungen |
| PUT/DELETE | `/api/reserves/{id}` | |
| GET | `/api/balance-sheet` | Bilanz mit allen Sachwerten und Schulden |
| POST | `/api/assets` | Sachwert oder Schuld anlegen |
| PUT/DELETE | `/api/assets/{id}` | |
| GET/PUT | `/api/accounts` | Konten; PUT ersetzt die ganze Liste |
| GET/PUT | `/api/settings` | Einstellungen |
| GET | `/api/notifications` | Ist ntfy eingerichtet? |
| POST | `/api/notifications/test` | Testnachricht verschicken |
| GET/POST | `/api/etfs` | ETF-Katalog |
| PUT/DELETE | `/api/etfs/{isin}` | ETF ändern/löschen (nur ohne Sparplan) |
| GET/POST | `/api/investment-plans` | Sparpläne |
| GET/PUT/DELETE | `/api/investment-plans/{id}` | |
| POST | `/api/simulations` | Simulation eines (ungespeicherten) Plans |
| GET | `/q/health`, `/q/openapi`, `/q/swagger-ui` | Betrieb / Doku |

Geldbeträge sind im Backend `BigDecimal` (2 Nachkommastellen), Simulationswerte `double` (gerundet auf Cent).

### 1.6 Datenmodell (PostgreSQL, Flyway)

```
account         (id, name, color, sort_order, active, rule, target_amount, receives_income, direct_debit, market_valued)
budget_category (id, name, color, savings, sort_order, account_id → account)
budget_item     (id, name, amount, type, category_id → budget_category, note)
subscription    (id, name, amount, billing_cycle, category, start_date, active, note, account_id → account)
month_amounts   (id, month, income, investment, spending)
month_balance   (id, month, distributed)
account_balance (month_balance_id → month_balance, account_id → account, amount)
reserve         (id, name, amount, monthly, debited, debit_day, already_saved, start_month, due_month, due_date, paid_on,
                 reminded_for, account_id → account)
asset           (id, name, kind, purchase_price, market_value, valued_on, note)
settings        (eine Zeile: debit_reminder, debit_days_before, balance_reminder, balance_days_before, reminder_hour,
                 planning_day, due_soon_days, stale_months, balance_reminded_for, time_zone, locale, currency)
etf             (id, isin, name, index_name, asset_class, ter, expected_return, volatility)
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
├── backend/            Quarkus (account/, budget/, month/, reminder/, settings/, subscription/, investment/ Pakete)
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
- Mehrere Depots mit eigenem Sparplan, Rebalancing, Korrelationen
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
