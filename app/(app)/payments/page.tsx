import Link from "next/link";
import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { money, date, todayISO, monthStartISO } from "@/lib/format";
import { optionList } from "@/lib/options";
import { Badge, Card, PageHeader, btnGhost, input, th, td } from "@/components/ui";
import PrintButton from "@/components/PrintButton";

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession(["ADMIN", "STAFF"]);
  const sp = await searchParams;
  const ok = (s?: string) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
  const from = ok(sp.from) ? sp.from : monthStartISO();
  const to = ok(sp.to) ? sp.to : todayISO();
  const method = ["CASH", "ABA", "OTHER"].includes(sp.method) ? sp.method : "";
  const rows = await sql<any>(
    `SELECT p.*, i.number, i.description, s.name_kh, s.code FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN students s ON s.id=i.student_id
     WHERE p.paid_at BETWEEN $1 AND $2 AND ($3 = '' OR p.method=$3) ORDER BY p.paid_at DESC, p.id DESC`, [from, to, method]
  );
  const total = rows.reduce((a, r) => a + r.amount, 0);
  return (
    <div>
      <PageHeader title="ការទូទាត់ (ចំណូល)" sub={`💰 ${date(from)} → ${date(to)} · ${rows.length} ប្រតិបត្តិការ · ${money(total)}`}>
        <PrintButton className={btnGhost} />
      </PageHeader>
      <Card className="print-area">
        <form className="mb-4 flex flex-wrap gap-2 print:hidden">
          <input type="date" name="from" defaultValue={from} className={`${input} w-auto`} />
          <input type="date" name="to" defaultValue={to} className={`${input} w-auto`} />
          <select name="method" defaultValue={method} className={`${input} w-auto`}>
            <option value="">គ្រប់មធ្យោបាយ</option>
            {optionList("method").map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <button className={btnGhost}>🔍 បង្ហាញ</button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full"><thead className="border-b border-white/10"><tr>
            <th className={th}>កាលបរិច្ឆេទ</th><th className={th}>វិក្កយបត្រ</th><th className={th}>សិស្ស</th><th className={th}>បរិយាយ</th><th className={th}>មធ្យោបាយ</th><th className={`${th} text-right`}>ទឹកប្រាក់</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((r) => (
                <tr key={r.id}><td className={td}>{date(r.paid_at)}</td>
                  <td className={td}><Link href={`/invoices/${r.invoice_id}`} className="text-sky-300 hover:underline">{r.number}</Link></td>
                  <td className={td}>{r.name_kh}</td><td className={td}>{r.description}</td><td className={td}><Badge value={r.method} options="method" /></td>
                  <td className={`${td} text-right text-emerald-300`}>{money(r.amount)}</td></tr>
              ))}
              <tr className="font-semibold"><td colSpan={5} className={td}>សរុប</td><td className={`${td} text-right`}>{money(total)}</td></tr>
            </tbody></table>
        </div>
      </Card>
    </div>
  );
}
