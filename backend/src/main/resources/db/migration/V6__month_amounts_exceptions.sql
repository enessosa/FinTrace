-- Der allgemeine Plan steht jetzt nur noch im Monatsbudget, month_amounts enthält nur Ausnahmen für einen Monat.
-- "spending" umfasst dort jetzt auch die Ausgaben aus dem Monatsbudget.
UPDATE month_amounts SET spending = spending + (
    SELECT COALESCE(SUM(i.amount), 0) FROM budget_item i LEFT JOIN budget_category c ON c.id = i.category_id
    WHERE i.type = 'EXPENSE' AND NOT COALESCE(c.savings, FALSE))
WHERE NOT onward;

-- Bisher ab einem Monat gültige Werte ins Monatsbudget übernehmen, soweit sie dort fehlen
INSERT INTO budget_item (name, amount, type)
SELECT 'Gehalt', income, 'INCOME' FROM (SELECT * FROM month_amounts WHERE onward ORDER BY month DESC LIMIT 1) a
WHERE income > 0 AND NOT EXISTS (SELECT 1 FROM budget_item WHERE type = 'INCOME');

INSERT INTO budget_item (name, amount, type, category_id)
SELECT 'Depot', investment, 'EXPENSE', c.id
FROM (SELECT * FROM month_amounts WHERE onward ORDER BY month DESC LIMIT 1) a,
     (SELECT id FROM budget_category WHERE savings ORDER BY sort_order LIMIT 1) c
WHERE investment > 0 AND NOT EXISTS (
    SELECT 1 FROM budget_item i JOIN budget_category s ON s.id = i.category_id WHERE i.type = 'EXPENSE' AND s.savings);

INSERT INTO budget_item (name, amount, type, category_id)
SELECT 'Zum freien Ausgeben', spending, 'EXPENSE', (SELECT id FROM budget_category WHERE name = 'Sonstiges')
FROM (SELECT * FROM month_amounts WHERE onward ORDER BY month DESC LIMIT 1) a
WHERE spending > 0;

DELETE FROM month_amounts WHERE onward;
ALTER TABLE month_amounts DROP COLUMN onward;
ALTER TABLE month_amounts ADD UNIQUE (month);
