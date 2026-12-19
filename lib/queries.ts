// All income = student payments (by invoice kind) + other income entries
export const INCOME_SQL = `
  SELECT p.paid_at AS d, i.kind AS category, p.method, i.description || ' — ការទូទាត់ពី ' || s.name_kh || ' (' || i.number || ')' AS description,
         p.amount, '/invoices/' || i.id AS href
  FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN students s ON s.id=i.student_id
  WHERE p.paid_at BETWEEN $1 AND $2
  UNION ALL
  SELECT x.income_date, x.category, x.method, x.description || COALESCE(' — ' || s.name_kh, ''), x.amount, '/r/incomes?edit=' || x.id
  FROM incomes x LEFT JOIN students s ON s.id=x.student_id WHERE x.income_date BETWEEN $1 AND $2`;

