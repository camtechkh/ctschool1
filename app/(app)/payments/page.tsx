import Link from "next/link";
import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/modules";
import { money, date } from "@/lib/format";
import { getPeriod } from "@/lib/period";
import { optionList, OPTIONS } from "@/lib/options";
import { Badge, Card, PageHeader, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";
import PeriodFilter from "@/components/PeriodFilter";

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession(FINANCE_ROLES);
  const sp = await searchParams;
  const per = getPeriod(sp);
  const method = OPTIONS.method[sp.method] ? sp.method : "";
  const q = sp.q?.trim() || "";
  const rows = await sql<any>(
    `SELECT p.*, i.number, i.description, s.id AS sid, s.name_kh, s.code FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN students s ON s.id=i.student_id
     WHERE p.paid_at BETWEEN $1 AND $2 AND ($3 = '' OR p.method=$3)
       AND ($4 = '' OR p.receipt_no ILIKE '%'||$4||'%' OR i.number ILIKE '%'||$4||'%' OR s.name_kh ILIKE '%'||$4||'%' OR s.name_en ILIKE '%'||$4||'%' OR s.code ILIKE '%'||$4||'%')
     ORDER BY p.paid_at DESC, p.id DESC`, [per.from, per.to, method, q]
  );
  const total = rows.reduce((a, r) => a + r.amount, 0);
  const byMethod = Object.entries(rows.reduce((a: Record<string, number>, r) => ({ ...a, [r.method]: (a[r.method] || 0) + r.amount }), {}));
  return (
    <div>
      <PageHeader title="ការទូទាត់" sub={`💰 សរុប ${rows.length} ការទូទាត់ • ${money(total)}`}>
        <ExportBar target="pay-table" filename="Payments" title="ការទូទាត់" landscape />
      </PageHeader>
      <PeriodFilter path="/payments" period={per} keep={{ method, q }}>
        <select name="method" defaultValue={method} className={`${input} !w-auto`}>
          <option value="">គ្រប់មធ្យោបាយ</option>
          {optionList("method").map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input name="q" defaultValue={q} placeholder="ស្វែងរក លេខបង្កាន់ដៃ សិស្ស..." className={`${input} !w-56`} />
      </PeriodFilter>
      <div className="mb-4 flex flex-wrap gap-2">
        {byMethod.map(([k, v]) => <div key={k} className="rounded-lg border border-white/10 bg-[#161b22] px-3 py-2 text-sm"><Badge value={k} options="method" /> <span className="ml-1 text-white">{money(v as number)}</span></div>)}
      </div>
      <Card>
        <div className="overflow-x-auto" id="pay-table">
          <ReportHeader title="របាយការណ៍ការទូទាត់" sub={`${date(per.from)} → ${date(per.to)}`} />
          <table className="w-full"><thead className="border-b border-white/10"><tr>
            <th className={th}>#</th><th className={th}>លេខបង្កាន់ដៃ</th><th className={th}>វិក្កយបត្រ</th><th className={th}>សិស្ស</th><th className={th}>បរិយាយ</th><th className={th}>មធ្យោបាយ</th><th className={th}>ថ្ងៃទូទាត់</th><th className={`${th} text-right`}>ចំនួនទឹកប្រាក់</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td className={`${td} text-slate-500`}>{i + 1}</td>
                  <td className={td}>{r.receipt_no}</td>
                  <td className={td}><Link href={`/invoices/${r.invoice_id}`} className="text-sky-300 hover:underline">{r.number}</Link></td>
                  <td className={td}><Link href={`/students/${r.sid}`} className="hover:underline">{r.name_kh}</Link></td>
                  <td className={`${td} max-w-[260px] truncate text-xs`}>{r.description}</td>
                  <td className={td}><Badge value={r.method} options="method" /></td>
                  <td className={td}>{date(r.paid_at)}</td>
                  <td className={`${td} text-right text-emerald-300`}>{money(r.amount)}</td>
                </tr>
              ))}
              <tr className="border-t border-white/20 font-semibold"><td colSpan={7} className={td}>សរុប</td><td className={`${td} text-right`}>{money(total)}</td></tr>
            </tbody></table>
        </div>
      </Card>
    </div>
  );
}
