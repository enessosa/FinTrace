-- Ob das Gehalt für den Monat bei der Bestandsaufnahme schon in den Ständen steckt.
-- Bisherige Einträge sind ohne Gehalt gespeichert, das entspricht PENDING.
ALTER TABLE month_balance
    ADD COLUMN salary VARCHAR(16) NOT NULL DEFAULT 'PENDING'
        CHECK (salary IN ('PENDING', 'RECEIVED', 'DISTRIBUTED'));
