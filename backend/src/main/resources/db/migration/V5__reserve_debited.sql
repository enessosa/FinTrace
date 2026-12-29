-- Feste Rücklage: TRUE = wird jeden Monat abgebucht, FALSE = sammelt sich an
ALTER TABLE reserve ADD COLUMN debited BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE reserve SET debited = TRUE WHERE monthly;
