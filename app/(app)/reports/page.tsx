import Link from "next/link";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { money, date } from "@/lib/format";
import { getPeriod } from "@/lib/period";
import { OPTIONS } from "@/lib/options";
import { INCOME_SQL } from "@/lib/queries";
import { Card, PageHeader, Stat, btnGhost, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";
import PeriodFilter from "@/components/PeriodFilter";

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession(["ADMIN", "ACCOUNTANT"]);
  const sp = await searchParams;
  const per = getPeriod(sp);
  const inc = await sql<any>(`SELECT category, method, SUM(amount)::float AS total FROM (${INCOME_SQL}) t GROUP BY 1, 2`, [per.from, per.to]);
  const exp = await sql<any>("SELECT category, method, SUM(amount)::float AS total FROM expenses WHERE expense_date BETWEEN $1 AND $2 GROUP BY 1, 2", [per.from, per.to]);
  const st = await one<any>(
    `SELECT (SELECT COUNT(*) FROM students WHERE status='ACTIVE') AS active,
            (SELECT COUNT(*) FROM students WHERE registered_at BETWEEN $1 AND $2) AS new_students,
            (SELECT COUNT(*) FROM classes WHERE status='RUNNING') AS classes,
            (SELECT COUNT(*) FROM teachers WHERE status='ACTIVE') AS teachers,
            (SELECT COALESCE(SUM(GREATEST(i.amount-i.discount-COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id=i.id),0),0)),0) FROM invoices i WHERE NOT i.cancelled) AS owed`,
    [per.from, per.to]
  );
  const byCourse = await sql<any>(
    `SELECT co.name, COUNT(DISTINCT e.student_id) FILTER (WHERE e.status='STUDYING') AS studying, COUNT(DISTINCT e.student_id) FILTER (WHERE e.enrolled_at BETWEEN $1 AND $2) AS new_enrolled,
       COALESCE((SELECT SUM(p.amount) FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN classes c2 ON c2.id=i.class_id WHERE c2.course_id=co.id AND p.paid_at BETWEEN $1 AND $2),0)::float AS income
     FROM courses co LEFT JOIN classes c ON c.course_id=co.id LEFT JOIN enrollments e ON e.class_id=c.id GROUP BY co.id ORDER BY co.code`, [per.from, per.to]
  );
  const monthly = await sql<any>(
    `SELECT to_char(m, 'YYYY-MM') AS ym,
       (SELECT COUNT(*) FROM students WHERE date_trunc('month', registered_at)=m) AS new_students,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE date_trunc('month', paid_at)=m)::float + (SELECT COALESCE(SUM(amount),0) FROM incomes WHERE date_trunc('month', income_date)=m)::float AS income,
       (SELECT COALESCE(SUM(amount),0) FROM expenses WHERE date_trunc('month', expense_date)=m)::float AS expense
     FROM generate_series(date_trunc('month', $1::date) - interval '5 months', date_trunc('month', $1::date), interval '1 month') m ORDER BY m`, [per.to]
  );
  const ti = inc.reduce((a, r) => a + r.total, 0), te = exp.reduce((a, r) => a + r.total, 0);
  const group = (rows: any[], key: string) => Object.entries(rows.reduce((a: Record<string, number>, r) => ({ ...a, [r[key]]: (a[r[key]] || 0) + r.total }), {})) as [string, number][];
  const peak = Math.max(1, ...monthly.map((m) => Math.max(m.income, m.expense)));
  return (
    <div>
      <PageHeader title="របាយការណ៍" sub="💰 សង្ខេបហិរញ្ញវត្ថុ និងស្ថិតិទូទៅ">
        <Link href="/salary" className={btnGhost}>របាយការណ៍ប្រាក់ខែ</Link>
        <Link href="/teacher-reports" className={btnGhost}>របាយការណ៍ពីគ្រូ</Link>
        <Link href={`/students?from=${per.from}&to=${per.to}`} className={btnGhost}>{st.new_students} សិស្សថ្មី</Link>
        <ExportBar target="rep-area" filename="Report" title="របាយការណ៍សង្ខេប" />
      </PageHeader>
      <PeriodFilter path="/reports" period={per} />
      <div id="rep-area" className="space-y-4">
        <ReportHeader title="របាយការណ៍សង្ខេបហិរញ្ញវត្ថុ និងស្ថិតិ" sub={`${date(per.from)} → ${date(per.to)}`} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="ចំណូល" value={money(ti)} icon="📈" tone="green" href={`/income?from=${per.from}&to=${per.to}`} />
          <Stat label="ចំណាយ" value={money(te)} icon="📉" tone="red" href={`/r/expenses`} />
          <Stat label="ចំណេញ" value={money(ti - te)} icon="💵" tone={ti - te >= 0 ? "green" : "red"} href={`/net-balance?from=${per.from}&to=${per.to}`} />
          <Stat label="នៅជំពាក់សរុប" value={money(st.owed)} icon="⏳" tone="amber" href="/notifications" />
          <Stat label="សិស្សកំពុងសិក្សា" value={st.active} icon="🎓" tone="blue" />
          <Stat label="សិស្សថ្មី (ក្នុងរយៈពេល)" value={st.new_students} icon="🆕" tone="violet" />
          <Stat label="ថ្នាក់កំពុងដំណើរការ" value={st.classes} icon="🏫" tone="blue" />
          <Stat label="គ្រូបង្រៀន" value={st.teachers} icon="👩‍🏫" tone="green" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="ចំណូល តាមប្រភេទ">
            <table className="w-full"><tbody className="divide-y divide-white/5">
              {group(inc, "category").map(([k, v]) => <tr key={k}><td className={td}>{OPTIONS.incomeCategory[k]?.[0] ?? k}</td><td className={`${td} text-right`}>{money(v)}</td></tr>)}
              <tr className="font-semibold"><td className={td}>សរុប</td><td className={`${td} text-right`}>{money(ti)}</td></tr>
            </tbody></table>
            <div className="mt-3 border-t border-white/10 pt-2 text-sm">{group(inc, "method").map(([k, v]) => <div key={k} className="flex justify-between py-0.5"><span className="text-slate-400">{OPTIONS.method[k]?.[0]}</span><span>{money(v)}</span></div>)}</div>
          </Card>
          <Card title="ចំណាយ តាមប្រភេទ">
            <table className="w-full"><tbody className="divide-y divide-white/5">
              {group(exp, "category").map(([k, v]) => <tr key={k}><td className={td}>{OPTIONS.expenseCategory[k]?.[0] ?? k}</td><td className={`${td} text-right`}>{money(v)}</td></tr>)}
              <tr className="font-semibold"><td className={td}>សរុប</td><td className={`${td} text-right`}>{money(te)}</td></tr>
            </tbody></table>
            <div className="mt-3 border-t border-white/10 pt-2 text-sm">{group(exp, "method").map(([k, v]) => <div key={k} className="flex justify-between py-0.5"><span className="text-slate-400">{OPTIONS.method[k]?.[0]}</span><span>{money(v)}</span></div>)}</div>
          </Card>
        </div>
        <Card title="តាមវគ្គសិក្សា">
          <table className="w-full"><thead><tr><th className={th}>វគ្គសិក្សា</th><th className={th}>សិស្សកំពុងសិក្សា</th><th className={th}>ចុះឈ្មោះថ្មី</th><th className={`${th} text-right`}>ចំណូល</th></tr></thead>
            <tbody className="divide-y divide-white/5">{byCourse.map((r) => <tr key={r.name}><td className={td}>{r.name}</td><td className={td}>{r.studying}</td><td className={td}>{r.new_enrolled}</td><td className={`${td} text-right`}>{money(r.income)}</td></tr>)}</tbody></table>
        </Card>
        <Card title="៦ ខែចុងក្រោយ">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex h-44 items-end gap-3">
              {monthly.map((m) => (
                <div key={m.ym} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-36 w-full items-end justify-center gap-1">
                    <div className="w-1/3 rounded-t bg-emerald-500/70" style={{ height: `${(100 * m.income) / peak}%` }} />
                    <div className="w-1/3 rounded-t bg-rose-500/70" style={{ height: `${(100 * m.expense) / peak}%` }} />
                  </div>
                  <div className="text-[11px] text-slate-400">{m.ym.slice(5)}/{m.ym.slice(2, 4)}</div>
                </div>
              ))}
            </div>
            <table className="w-full"><thead><tr><th className={th}>ខែ</th><th className={th}>សិស្សថ្មី</th><th className={`${th} text-right`}>ចំណូល</th><th className={`${th} text-right`}>ចំណាយ</th><th className={`${th} text-right`}>ចំណេញ</th></tr></thead>
              <tbody className="divide-y divide-white/5">{monthly.map((m) => <tr key={m.ym}><td className={td}>{m.ym}</td><td className={td}>{m.new_students}</td><td className={`${td} text-right`}>{money(m.income)}</td><td className={`${td} text-right`}>{money(m.expense)}</td><td className={`${td} text-right`}>{money(m.income - m.expense)}</td></tr>)}</tbody></table>
          </div>
        </Card>
      </div>
    </div>
  );
}
