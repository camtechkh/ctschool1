import Link from "next/link";
import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/modules";
import { money, date, todayISO } from "@/lib/format";
import { getPeriod } from "@/lib/period";
import { optionList } from "@/lib/options";
import { sellBook, deleteBookSale, stockInBook } from "@/lib/actions3";
import { Badge, Card, Flash, PageHeader, Stat, btnGhost, btnPrimary, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";
import PeriodFilter from "@/components/PeriodFilter";
import ConfirmButton from "@/components/ConfirmButton";

export default async function BooksPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireSession(FINANCE_ROLES);
  const sp = await searchParams;
  const per = getPeriod(sp);
  const books = await sql<any>(
    `SELECT b.*, co.name AS course,
       COALESCE((SELECT SUM(qty) FROM book_sales x WHERE x.book_id=b.id AND x.sale_date BETWEEN $1 AND $2),0)::int AS sold,
       COALESCE((SELECT SUM(qty*price) FROM book_sales x WHERE x.book_id=b.id AND x.sale_date BETWEEN $1 AND $2),0)::float AS revenue,
       COALESCE((SELECT SUM(qty) FROM book_stock_in x WHERE x.book_id=b.id AND x.in_date BETWEEN $1 AND $2),0)::int AS stock_in
     FROM books b LEFT JOIN courses co ON co.id=b.course_id ORDER BY b.code`, [per.from, per.to]
  );
  const sales = await sql<any>(
    `SELECT x.*, b.title, b.cost::float AS unit_cost, st.name_kh FROM book_sales x JOIN books b ON b.id=x.book_id LEFT JOIN students st ON st.id=x.student_id
     WHERE x.sale_date BETWEEN $1 AND $2 ORDER BY x.sale_date DESC, x.id DESC`, [per.from, per.to]
  );
  const students = await sql<any>("SELECT id, code, name_kh FROM students WHERE status='ACTIVE' ORDER BY name_kh");
  const active = books.filter((b) => b.status === "ACTIVE");
  const rev = books.reduce((a, b) => a + b.revenue, 0);
  const qty = books.reduce((a, b) => a + b.sold, 0);
  const profit = sales.reduce((a, x) => a + x.qty * (x.price - x.unit_cost), 0);
  const low = books.filter((b) => b.status === "ACTIVE" && b.stock <= 5);
  return (
    <div className="space-y-4">
      <PageHeader title="របាយការណ៍សៀវភៅ" sub="💰 លក់សៀវភៅ · ស្តុក · ចំណេញ (លក់ = ចំណូល «ថ្លៃសៀវភៅ»)">
        <Link href="/r/books" className={btnGhost}>📚 បញ្ជីសៀវភៅ / បន្ថែម</Link>
        <ExportBar target="book-area" filename="Book_Report" title="របាយការណ៍សៀវភៅ" landscape />
      </PageHeader>
      <Flash sp={sp} />
      <PeriodFilter path="/books" period={per} />
      {!books.length && <Card><p className="text-sm text-slate-400">មិនទាន់មានសៀវភៅ។ <Link href="/r/books?new=1" className="text-sky-300">＋ បន្ថែមសៀវភៅ</Link></p></Card>}
      {books.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2 print:hidden">
          <Card title="🛒 លក់សៀវភៅ">
            <form action={sellBook} className="grid gap-2 md:grid-cols-2">
              <select name="book_id" required className={`${input} md:col-span-2`}>
                <option value="">— ជ្រើសសៀវភៅ —</option>
                {active.map((b) => <option key={b.id} value={b.id} disabled={b.stock <= 0}>{b.code} · {b.title} · ${b.price} · ស្តុក {b.stock}</option>)}
              </select>
              <select name="student_id" className={`${input} md:col-span-2`}>
                <option value="">— សិស្ស (ស្រេចចិត្ត) —</option>
                {students.map((x) => <option key={x.id} value={x.id}>{x.code} · {x.name_kh}</option>)}
              </select>
              <input name="qty" type="number" min={1} defaultValue={1} className={input} placeholder="ចំនួន" />
              <input name="price" type="number" step="any" className={input} placeholder="តម្លៃ (ទុកទទេ = តម្លៃដើម)" />
              <select name="method" className={input}>{optionList("method").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <input name="sale_date" type="date" defaultValue={todayISO()} className={input} />
              <button className={`${btnPrimary} md:col-span-2 justify-center`}>💵 លក់</button>
            </form>
          </Card>
          <Card title="📦 បញ្ចូលស្តុក">
            <form action={stockInBook} className="grid gap-2 md:grid-cols-2">
              <select name="book_id" required className={`${input} md:col-span-2`}>
                <option value="">— ជ្រើសសៀវភៅ —</option>
                {books.map((b) => <option key={b.id} value={b.id}>{b.code} · {b.title} · ស្តុក {b.stock}</option>)}
              </select>
              <input name="qty" type="number" min={1} required className={input} placeholder="ចំនួនបញ្ចូល" />
              <input name="cost" type="number" step="any" className={input} placeholder="ថ្លៃដើមក្នុងមួយក្បាល $" />
              <input name="supplier" className={input} placeholder="អ្នកផ្គត់ផ្គង់" />
              <select name="method" className={input}>{optionList("method").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <label className="flex items-center gap-2 text-sm text-slate-300 md:col-span-2"><input type="checkbox" name="expense" defaultChecked /> កត់ត្រាជាចំណាយ (សម្ភារៈ)</label>
              <button className={`${btnGhost} md:col-span-2 justify-center`}>📦 បញ្ចូលស្តុក</button>
            </form>
          </Card>
        </div>
      )}
      <div id="book-area" className="space-y-4">
        <ReportHeader title="របាយការណ៍សៀវភៅ" sub={`${date(per.from)} → ${date(per.to)}`} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="ចំនួនលក់" value={`${qty} ក្បាល`} icon="📚" tone="blue" />
          <Stat label="ចំណូលលក់" value={money(rev)} icon="💵" tone="green" />
          <Stat label="ចំណេញ (លក់ − ថ្លៃដើម)" value={money(profit)} icon="📈" tone="violet" />
          <Stat label="ស្តុកជិតអស់ (≤5)" value={low.length} icon="⚠️" tone={low.length ? "amber" : "green"} />
        </div>
        <Card title="ស្តុក និងការលក់តាមសៀវភៅ">
          <div className="overflow-x-auto">
            <table className="w-full"><thead className="border-b border-white/10"><tr>
              <th className={th}>កូដ</th><th className={th}>ចំណងជើង</th><th className={th}>វគ្គ</th><th className={`${th} text-right`}>តម្លៃ</th><th className={`${th} text-right`}>ថ្លៃដើម</th>
              <th className={`${th} text-right`}>បញ្ចូល</th><th className={`${th} text-right`}>លក់</th><th className={`${th} text-right`}>ចំណូល</th><th className={`${th} text-right`}>ស្តុកនៅសល់</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {books.map((b) => (
                  <tr key={b.id}>
                    <td className={td}>{b.code}</td><td className={td}>{b.title}</td><td className={`${td} text-xs`}>{b.course || "-"}</td>
                    <td className={`${td} text-right`}>{money(b.price)}</td><td className={`${td} text-right`}>{money(b.cost)}</td>
                    <td className={`${td} text-right`}>{b.stock_in}</td><td className={`${td} text-right`}>{b.sold}</td><td className={`${td} text-right`}>{money(b.revenue)}</td>
                    <td className={`${td} text-right ${b.stock <= 5 ? "text-amber-300" : ""}`}>{b.stock}</td>
                  </tr>
                ))}
                <tr className="border-t border-white/20 font-semibold"><td colSpan={6} className={td}>សរុប</td><td className={`${td} text-right`}>{qty}</td><td className={`${td} text-right`}>{money(rev)}</td><td className={td}></td></tr>
              </tbody></table>
          </div>
        </Card>
        <Card title={`ប្រវត្តិលក់ (${sales.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full"><thead className="border-b border-white/10"><tr>
              <th className={th}>កាលបរិច្ឆេទ</th><th className={th}>សៀវភៅ</th><th className={th}>សិស្ស</th><th className={`${th} text-right`}>ចំនួន</th><th className={`${th} text-right`}>តម្លៃ</th><th className={`${th} text-right`}>សរុប</th><th className={th}>មធ្យោបាយ</th><th className={`${th} no-export`}></th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {sales.map((x) => (
                  <tr key={x.id}>
                    <td className={td}>{date(x.sale_date)}</td><td className={td}>{x.title}</td><td className={td}>{x.name_kh || "-"}</td>
                    <td className={`${td} text-right`}>{x.qty}</td><td className={`${td} text-right`}>{money(x.price)}</td><td className={`${td} text-right`}>{money(x.qty * x.price)}</td>
                    <td className={td}><Badge value={x.method} options="method" /></td>
                    <td className={`${td} no-export`}>{(s.role === "ADMIN" || s.role === "ACCOUNTANT") && <form action={deleteBookSale.bind(null, x.id)}><ConfirmButton message="លុបការលក់នេះ? (ស្តុកនឹងត្រឡប់វិញ)" className="text-xs text-rose-300">លុប</ConfirmButton></form>}</td>
                  </tr>
                ))}
                {!sales.length && <tr><td colSpan={8} className="py-6 text-center text-sm text-slate-500">មិនមានការលក់ក្នុងរយៈពេលនេះ</td></tr>}
              </tbody></table>
          </div>
        </Card>
      </div>
    </div>
  );
}
