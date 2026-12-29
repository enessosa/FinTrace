-- Tag der monatlichen Abbuchung und die Abbuchung, an die zuletzt erinnert wurde
ALTER TABLE reserve ADD COLUMN debit_day INTEGER CHECK (debit_day BETWEEN 1 AND 31);
ALTER TABLE reserve ADD COLUMN reminded_for DATE;
