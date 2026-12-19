import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { money, date } from "@/lib/format";
import { getPeriod } from "@/lib/period";
import { OPTIONS } from "@/lib/options";
import { Card, PageHeader, Stat, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";
import PeriodFilter from "@/components/PeriodFilter";
import { INCOME_SQL } from "@/lib/queries";

export default async function NetBalance({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession(["ADMIN", "ACCOUNTANT"]);
  const sp = await searchParams;
  const per = getPeriod(sp);
  const rows = await sql<any>(
    `SELECT d, 'IN' AS dir, category, method, description, amount FROM (${INCOME_SQL}) i
     UNION ALL SELECT expense_date, 'OUT', category, method, description || CASE WHEN supplier<>'' THEN ' — ' || supplier ELSE '' END, amount FROM expenses WHERE expense_date BETWEEN $1 AND $2
     ORDER BY 1, 2`, [per.from, per.to]
  );
  let bal = 0, inc = 0, exp = 0;
  const inM: Record<string, number> = {}, outM: Record<string, number> = {};
  const lines = rows.map((r) => {
    if (r.dir === "IN") { inc += r.amount; bal += r.amount; inM[r.method] = (inM[r.method] || 0) + r.amount; }
    else { exp += r.amount; bal -= r.amount; outM[r.method] = (outM[r.method] || 0) + r.amount; }
    return { ...r, bal };
  });
  const net = inc - exp;
  return (
    <div>
      <PageHeader title="ចំណេញ-ខាត" sub="💰 ចំណូល-ចំណាយក្នុងតារាងតែមួយ ងាយប្រៀបធៀប">
        <ExportBar target="nb-area" filename="Profit_Loss" title="ចំណេញ-ខាត" landscape />
      </PageHeader>
      <PeriodFilter path="/net-balance" period={per} />
      <div id="nb-area">
        <ReportHeader title="របាយការណ៍ចំណេញ-ខាត" sub={`${date(per.from)} → ${date(per.to)}`} />
        <div className="mb-4 grid gap-3 md:grid-cols-3">
          <Stat label="ចំណូលសរុប" value={money(inc)} icon="📈" tone="green" />
          <Stat label="ចំណាយសរុប" value={money(exp)} icon="📉" tone="red" />
          <Stat label="ចំណេញ/ខាតសុទ្ធ" value={money(net)} icon="💵" tone={net >= 0 ? "green" : "red"} />
        </div>
        <div className="mb-4 grid gap-3 md:grid-cols-2">
          <Card title="ចំណូល តាមមធ្យោបាយ">{Object.entries(inM).map(([k, v]) => <div key={k} className="flex justify-between py-1 text-sm"><span>{OPTIONS.method[k]?.[0]}</span><span className="text-emerald-300">{money(v)}</span></div>)}</Card>
          <Card title="ចំណាយ តាមមធ្យោបាយ">{Object.entries(outM).map(([k, v]) => <div key={k} className="flex justify-between py-1 text-sm"><span>{OPTIONS.method[k]?.[0]}</span><span className="text-rose-300">{money(v)}</span></div>)}</Card>
        </div>
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full"><thead className="border-b border-white/10"><tr>
              <th className={th}>កាលបរិច្ឆេទ</th><th className={th}>ប្រភេទ</th><th className={th}>បរិយាយ</th><th className={`${th} text-right`}>ចំណូល</th><th className={`${th} text-right`}>ចំណាយ</th><th className={`${th} text-right`}>សមតុល្យបូកសរុប</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {lines.map((r, i) => (
                  <tr key={i}>
                    <td className={td}>{date(r.d)}</td>
                    <td className={`${td} text-xs`}>{r.dir === "IN" ? OPTIONS.incomeCategory[r.category]?.[0] : OPTIONS.expenseCategory[r.category]?.[0] ?? r.category}</td>
                    <td className={`${td} text-xs`}>{r.description}</td>
                    <td className={`${td} text-right text-emerald-300`}>{r.dir === "IN" ? money(r.amount) : ""}</td>
                    <td className={`${td} text-right text-rose-300`}>{r.dir === "OUT" ? money(r.amount) : ""}</td>
                    <td className={`${td} text-right`}>{money(r.bal)}</td>
                  </tr>
                ))}
                <tr className="border-t border-white/20 font-semibold"><td colSpan={3} className={td}>សរុប</td><td className={`${td} text-right`}>{money(inc)}</td><td className={`${td} text-right`}>{money(exp)}</td><td className={`${td} text-right`}>{money(net)}</td></tr>
              </tbody></table>
          </div>
        </Card>
      </div>
    </div>
  );
}
