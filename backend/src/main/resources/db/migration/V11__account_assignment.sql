-- Ohne Angabe gilt das erste aktive Konto mit passender Regel.
ALTER TABLE subscription ADD COLUMN account_id BIGINT REFERENCES account (id);
ALTER TABLE budget_category ADD COLUMN account_id BIGINT REFERENCES account (id);
ALTER TABLE reserve ADD COLUMN account_id BIGINT REFERENCES account (id);
