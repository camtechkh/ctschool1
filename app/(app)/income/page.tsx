import Link from "next/link";
import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/modules";
import { money, date } from "@/lib/format";
import { getPeriod } from "@/lib/period";
import { optionList, OPTIONS } from "@/lib/options";
import { Badge, Card, PageHeader, btnPrimary, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";
import PeriodFilter from "@/components/PeriodFilter";
import { INCOME_SQL } from "@/lib/queries";

export default async function IncomePage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession(FINANCE_ROLES);
  const sp = await searchParams;
  const per = getPeriod(sp);
  const cat = OPTIONS.incomeCategory[sp.category] ? sp.category : "";
  const method = OPTIONS.method[sp.method] ? sp.method : "";
  const q = sp.q?.trim() || "";
  const rows = await sql<any>(
    `SELECT * FROM (${INCOME_SQL}) t WHERE ($3='' OR category=$3) AND ($4='' OR method=$4) AND ($5='' OR description ILIKE '%'||$5||'%') ORDER BY d DESC`,
    [per.from, per.to, cat, method, q]
  );
  const total = rows.reduce((a, r) => a + r.amount, 0);
  return (
    <div>
      <PageHeader title="ចំណូល" sub={`💰 សរុប ${money(total)} (${rows.length} ចំណុច)`}>
        <ExportBar target="inc-table" filename="Income" title="ចំណូល" landscape />
        <Link href="/r/incomes?new=1" className={btnPrimary}>＋ កត់ត្រាចំណូល</Link>
      </PageHeader>
      <PeriodFilter path="/income" period={per} keep={{ category: cat, method, q }}>
        <select name="category" defaultValue={cat} className={`${input} !w-auto`}>
          <option value="">គ្រប់ប្រភេទ</option>
          {optionList("incomeCategory").map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select name="method" defaultValue={method} className={`${input} !w-auto`}>
          <option value="">គ្រប់មធ្យោបាយ</option>
          {optionList("method").map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input name="q" defaultValue={q} placeholder="ស្វែងរក..." className={`${input} !w-48`} />
      </PeriodFilter>
      <Card>
        <div className="overflow-x-auto" id="inc-table">
          <ReportHeader title="របាយការណ៍ចំណូល" sub={`${date(per.from)} → ${date(per.to)}`} />
          <table className="w-full"><thead className="border-b border-white/10"><tr>
            <th className={th}>#</th><th className={th}>កាលបរិច្ឆេទ</th><th className={th}>ប្រភេទ</th><th className={th}>មធ្យោបាយ</th><th className={th}>បរិយាយ</th><th className={`${th} text-right`}>ចំនួនទឹកប្រាក់</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className={`${td} text-slate-500`}>{i + 1}</td><td className={td}>{date(r.d)}</td>
                  <td className={td}><Badge value={r.category} options="incomeCategory" /></td><td className={td}><Badge value={r.method} options="method" /></td>
                  <td className={`${td} text-xs`}><Link href={r.href} className="hover:underline">{r.description}</Link></td>
                  <td className={`${td} text-right text-emerald-300`}>{money(r.amount)}</td>
                </tr>
              ))}
              <tr className="border-t border-white/20 font-semibold"><td colSpan={5} className={td}>សរុប</td><td className={`${td} text-right`}>{money(total)}</td></tr>
            </tbody></table>
        </div>
      </Card>
    </div>
  );
}
