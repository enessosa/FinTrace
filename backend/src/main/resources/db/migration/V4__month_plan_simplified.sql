-- Bestandsaufnahme: Ist das Gehalt schon auf die Konten verteilt?
ALTER TABLE month_balance ADD COLUMN distributed BOOLEAN NOT NULL DEFAULT FALSE;
-- Bisherige Einträge enthalten kein unverteiltes Gehalt.
UPDATE month_balance SET distributed = TRUE;

-- Feste Rücklage: jeden Monat derselbe Betrag, ohne Fälligkeit
ALTER TABLE reserve ADD COLUMN monthly BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE reserve ALTER COLUMN due_month DROP NOT NULL;
ALTER TABLE reserve ADD CHECK (monthly = (due_month IS NULL));

-- Aufs Sparkonto geht jetzt, was die anderen Konten nicht brauchen.
ALTER TABLE month_amounts DROP COLUMN savings;

-- Einzelne Einnahmen und Ausgaben werden nicht mehr gepflegt, die Differenz der Bestandsaufnahmen reicht.
DROP TABLE month_entry;
