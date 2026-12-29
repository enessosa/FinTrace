-- Genau eine Zeile, FinTrace hat nur einen Benutzer
CREATE TABLE settings (
    id                       BIGINT PRIMARY KEY CHECK (id = 1),
    debit_reminder           BOOLEAN NOT NULL DEFAULT TRUE,
    debit_days_before        INTEGER NOT NULL DEFAULT 1,
    balance_reminder         BOOLEAN NOT NULL DEFAULT TRUE,
    balance_days_before      INTEGER NOT NULL DEFAULT 0,
    reminder_hour            INTEGER NOT NULL DEFAULT 9,
    planning_day             INTEGER NOT NULL DEFAULT 20,
    due_soon_days            INTEGER NOT NULL DEFAULT 14,
    stale_months             INTEGER NOT NULL DEFAULT 6,
    balance_reminded_for     DATE
);
INSERT INTO settings (id) VALUES (1);
