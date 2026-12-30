-- Region: gilt für Nachrichten, „heute“ und alle angezeigten Beträge
ALTER TABLE settings ADD COLUMN time_zone VARCHAR(64) NOT NULL DEFAULT 'Europe/Berlin';
ALTER TABLE settings ADD COLUMN locale VARCHAR(35) NOT NULL DEFAULT 'de-DE';
ALTER TABLE settings ADD COLUMN currency VARCHAR(3) NOT NULL DEFAULT 'EUR';
