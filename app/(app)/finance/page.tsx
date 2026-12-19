import Link from "next/link";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { money, todayISO, monthStartISO, date } from "@/lib/format";
import { OPTIONS } from "@/lib/options";
import { Card, PageHeader, Stat, btnGhost, btnPrimary, input, th, td } from "@/components/ui";
import PrintButton from "@/components/PrintButton";

export default async function FinancePage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession(["ADMIN", "STAFF"]);
  const sp = await searchParams;
  const ok = (s?: string) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
  const from = ok(sp.from) ? sp.from : monthStartISO();
  const to = ok(sp.to) ? sp.to : todayISO();
  const t = await one<any>(
    `SELECT (SELECT COALESCE(SUM(amount),0) FROM payments WHERE paid_at BETWEEN $1 AND $2) AS income,
            (SELECT COALESCE(SUM(amount),0) FROM expenses WHERE expense_date BETWEEN $1 AND $2) AS expense,
            (SELECT COALESCE(SUM(GREATEST(i.amount-i.discount-COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id=i.id),0),0)),0) FROM invoices i) AS owed`,
    [from, to]
  );
  const incByMethod = await sql<any>("SELECT method, SUM(amount) AS total FROM payments WHERE paid_at BETWEEN $1 AND $2 GROUP BY method", [from, to]);
  const expByMethod = await sql<any>("SELECT method, SUM(amount) AS total FROM expenses WHERE expense_date BETWEEN $1 AND $2 GROUP BY method", [from, to]);
  const expByCat = await sql<any>("SELECT category, SUM(amount) AS total FROM expenses WHERE expense_date BETWEEN $1 AND $2 GROUP BY category ORDER BY 2 DESC", [from, to]);
  const incByCourse = await sql<any>(
    `SELECT i.description, SUM(p.amount) AS total, COUNT(DISTINCT i.student_id) AS students FROM payments p JOIN invoices i ON i.id=p.invoice_id
     WHERE p.paid_at BETWEEN $1 AND $2 GROUP BY i.description ORDER BY 2 DESC`, [from, to]
  );
  const months = await sql<any>(
    `SELECT to_char(m, 'YYYY-MM') AS ym,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE date_trunc('month', paid_at)=m) AS income,
       (SELECT COALESCE(SUM(amount),0) FROM expenses WHERE date_trunc('month', expense_date)=m) AS expense
     FROM generate_series(date_trunc('month', $1::date) - interval '5 months', date_trunc('month', $1::date), interval '1 month') m ORDER BY m`, [to]
  );
  const peak = Math.max(1, ...months.map((m) => Math.max(m.income, m.expense)));
  const profit = t.income - t.expense;
  return (
    <div className="space-y-4">
      <PageHeader title="សង្ខេបហិរញ្ញវត្ថុ" sub={`💰 គ្រប់គ្រងហិរញ្ញវត្ថុ · ${date(from)} → ${date(to)}`}>
        <PrintButton className={btnGhost} />
        <Link href="/r/invoices?new=1" className={btnPrimary}>＋ វិក្កយបត្រ</Link>
        <Link href="/r/expenses?new=1" className={btnGhost}>＋ ចំណាយ</Link>
      </PageHeader>
      <form className="flex flex-wrap gap-2 print:hidden">
        <input type="date" name="from" defaultValue={from} className={`${input} w-auto`} />
        <input type="date" name="to" defaultValue={to} className={`${input} w-auto`} />
        <button className={btnGhost}>🔍 បង្ហាញ</button>
      </form>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="ចំណូល" value={money(t.income)} icon="📈" tone="green" href="/payments" />
        <Stat label="ចំណាយ" value={money(t.expense)} icon="📉" tone="red" href="/r/expenses" />
        <Stat label="ចំណេញ / ខាត" value={money(profit)} icon="💵" tone={profit >= 0 ? "green" : "red"} />
        <Stat label="នៅជំពាក់សរុប" value={money(t.owed)} icon="⏳" tone="amber" href="/r/invoices?pay=UNPAID" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="ចំណូល-ចំណាយ ៦ ខែចុងក្រោយ">
          <div className="flex h-48 items-end gap-3">
            {months.map((m) => (
              <div key={m.ym} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-40 w-full items-end justify-center gap-1">
                  <div title={money(m.income)} className="w-1/3 rounded-t bg-emerald-500/70" style={{ height: `${(100 * m.income) / peak}%` }} />
                  <div title={money(m.expense)} className="w-1/3 rounded-t bg-rose-500/70" style={{ height: `${(100 * m.expense) / peak}%` }} />
                </div>
                <div className="text-[11px] text-slate-400">{m.ym.slice(5)}/{m.ym.slice(2, 4)}</div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-4 text-xs text-slate-400"><span><i className="mr-1 inline-block h-2 w-2 rounded bg-emerald-500" />ចំណូល</span><span><i className="mr-1 inline-block h-2 w-2 rounded bg-rose-500" />ចំណាយ</span></div>
        </Card>
        <Card title="តាមមធ្យោបាយបង់ប្រាក់">
          <div className="grid grid-cols-2 gap-4">
            <div><div className="mb-2 text-sm text-emerald-300">ចំណូល</div>
              {incByMethod.map((r) => <div key={r.method} className="flex justify-between py-1 text-sm"><span>{OPTIONS.method[r.method]?.[0]}</span><span>{money(r.total)}</span></div>)}</div>
            <div><div className="mb-2 text-sm text-rose-300">ចំណាយ</div>
              {expByMethod.map((r) => <div key={r.method} className="flex justify-between py-1 text-sm"><span>{OPTIONS.method[r.method]?.[0]}</span><span>{money(r.total)}</span></div>)}</div>
          </div>
        </Card>
        <Card title="ចំណូលតាមវគ្គសិក្សា">
          <table className="w-full"><thead><tr><th className={th}>បរិយាយ</th><th className={th}>សិស្ស</th><th className={`${th} text-right`}>ទឹកប្រាក់</th></tr></thead>
            <tbody className="divide-y divide-white/5">{incByCourse.map((r, i) => <tr key={i}><td className={td}>{r.description}</td><td className={td}>{r.students}</td><td className={`${td} text-right`}>{money(r.total)}</td></tr>)}</tbody></table>
        </Card>
        <Card title="ចំណាយតាមប្រភេទ">
          <table className="w-full"><tbody className="divide-y divide-white/5">
            {expByCat.map((r) => <tr key={r.category}><td className={td}>{OPTIONS.expenseCategory[r.category]?.[0] ?? r.category}</td><td className={`${td} text-right`}>{money(r.total)}</td></tr>)}
          </tbody></table>
        </Card>
      </div>
    </div>
  );
}
