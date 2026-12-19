import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/modules";
import { money, date, todayISO } from "@/lib/format";
import { OPTIONS } from "@/lib/options";
import { Card, PageHeader, Stat, btnGhost, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";
import { INCOME_SQL } from "@/lib/queries";

export default async function DailyClosing({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireSession(FINANCE_ROLES);
  const sp = await searchParams;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.date || "") ? sp.date : todayISO();
  const inc = await sql<any>(`SELECT * FROM (${INCOME_SQL}) t ORDER BY d`, [day, day]);
  const exp = await sql<any>("SELECT * FROM expenses WHERE expense_date=$1 ORDER BY id", [day]);
  const ti = inc.reduce((a, r) => a + r.amount, 0), te = exp.reduce((a, r) => a + r.amount, 0);
  const methods = [...new Set([...inc.map((r) => r.method), ...exp.map((r) => r.method)])];
  const sum = (arr: any[], m: string) => arr.filter((r) => r.method === m).reduce((a, r) => a + r.amount, 0);
  return (
    <div>
      <PageHeader title="ការបិទបញ្ជីប្រចាំថ្ងៃ" sub="💰 សរុបចំណូល-ចំណាយពេញលេញសម្រាប់មួយថ្ងៃ ជាទម្រង់បិទបញ្ជីផ្លូវការ">
        <ExportBar target="close-area" filename={`Daily_Closing_${day}`} title={`បិទបញ្ជីប្រចាំថ្ងៃ ${date(day)}`} />
      </PageHeader>
      <form className="mb-4 flex items-center gap-2 print:hidden">
        <span className="text-sm text-slate-400">កាលបរិច្ឆេទ</span>
        <input type="date" name="date" defaultValue={day} className={`${input} !w-auto`} />
        <button className={btnGhost}>មើល</button>
      </form>
      <div id="close-area" className="space-y-4">
        <ReportHeader title="របាយការណ៍បិទបញ្ជីប្រចាំថ្ងៃ" sub={date(day)} />
        <p className="text-sm text-slate-400">កំពុងបង្ហាញ៖ {date(day)}</p>
        <div className="grid gap-3 md:grid-cols-3">
          <Stat label="ចំណូលថ្ងៃនេះ" value={money(ti)} icon="📈" tone="green" />
          <Stat label="ចំណាយថ្ងៃនេះ" value={money(te)} icon="📉" tone="red" />
          <Stat label="សុទ្ធថ្ងៃនេះ" value={money(ti - te)} icon="💵" tone={ti - te >= 0 ? "green" : "red"} />
        </div>
        <Card title="សង្ខេបតាមមធ្យោបាយ">
          <table className="w-full"><thead><tr><th className={th}>មធ្យោបាយ</th><th className={`${th} text-right`}>ចំណូល</th><th className={`${th} text-right`}>ចំណាយ</th><th className={`${th} text-right`}>សុទ្ធ (ត្រូវមានក្នុងដៃ/គណនី)</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {methods.map((m) => <tr key={m}><td className={td}>{OPTIONS.method[m]?.[0] ?? m}</td><td className={`${td} text-right`}>{money(sum(inc, m))}</td><td className={`${td} text-right`}>{money(sum(exp, m))}</td><td className={`${td} text-right font-semibold`}>{money(sum(inc, m) - sum(exp, m))}</td></tr>)}
              <tr className="border-t border-white/20 font-semibold"><td className={td}>សរុប</td><td className={`${td} text-right`}>{money(ti)}</td><td className={`${td} text-right`}>{money(te)}</td><td className={`${td} text-right`}>{money(ti - te)}</td></tr>
            </tbody></table>
        </Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title={`ចំណូល (${inc.length})`}>
            <table className="w-full"><thead><tr><th className={th}>ប្រភេទ</th><th className={th}>បរិយាយ</th><th className={th}>មធ្យោបាយ</th><th className={`${th} text-right`}>ចំនួន</th></tr></thead>
              <tbody className="divide-y divide-white/5">{inc.map((r, i) => <tr key={i}><td className={`${td} text-xs`}>{OPTIONS.incomeCategory[r.category]?.[0]}</td><td className={`${td} text-xs`}>{r.description}</td><td className={`${td} text-xs`}>{OPTIONS.method[r.method]?.[0]}</td><td className={`${td} text-right`}>{money(r.amount)}</td></tr>)}</tbody></table>
          </Card>
          <Card title={`ចំណាយ (${exp.length})`}>
            <table className="w-full"><thead><tr><th className={th}>ប្រភេទ</th><th className={th}>បរិយាយ</th><th className={th}>មធ្យោបាយ</th><th className={`${th} text-right`}>ចំនួន</th></tr></thead>
              <tbody className="divide-y divide-white/5">{exp.map((r) => <tr key={r.id}><td className={`${td} text-xs`}>{OPTIONS.expenseCategory[r.category]?.[0]}</td><td className={`${td} text-xs`}>{r.description}</td><td className={`${td} text-xs`}>{OPTIONS.method[r.method]?.[0]}</td><td className={`${td} text-right`}>{money(r.amount)}</td></tr>)}</tbody></table>
          </Card>
        </div>
        <div className="export-only mt-10 grid grid-cols-2 text-center text-sm">
          <div>អ្នករៀបចំ<div className="mt-14">{s.name}</div></div>
          <div>អ្នកពិនិត្យ / អនុម័ត<div className="mt-14">........................</div></div>
        </div>
      </div>
    </div>
  );
}
