import Link from "next/link";
import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { date, todayISO } from "@/lib/format";
import { optionList, OPTIONS } from "@/lib/options";
import { Badge, Card, Flash, PageHeader, Stat, btnGhost, btnPrimary, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";

const PAGE = 25;

export default async function StudentsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const sp = await searchParams;
  const t = todayISO();
  const [stats] = await sql<any>(
    `SELECT COUNT(*) FILTER (WHERE registered_at = $1) AS today,
            COUNT(*) FILTER (WHERE registered_at >= $1::date - ((EXTRACT(ISODOW FROM $1::date)::int) - 1)) AS week,
            COUNT(*) FILTER (WHERE registered_at >= date_trunc('month', $1::date)) AS month,
            COUNT(*) FILTER (WHERE status='ACTIVE') AS active, COUNT(*) AS total,
            COUNT(*) FILTER (WHERE telegram_chat_id<>'') AS tg
     FROM students`, [t]
  );
  const classes = await sql<any>("SELECT id, name FROM classes WHERE status<>'DONE' ORDER BY name");

  const where: string[] = [];
  const v: unknown[] = [];
  const add = (cond: string, val: unknown) => { v.push(val); where.push(cond.replaceAll("?", `$${v.length}`)); };
  if (sp.q) add("(s.code ILIKE ? OR s.name_kh ILIKE ? OR s.name_en ILIKE ? OR s.phone ILIKE ? OR s.parent_phone ILIKE ?)", `%${sp.q}%`);
  if (sp.status && OPTIONS.studentStatus[sp.status]) add("s.status = ?", sp.status);
  if (sp.class) add("EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id=s.id AND e.class_id=?)", Number(sp.class));
  if (/^\d{4}-\d{2}-\d{2}$/.test(sp.from || "")) add("s.registered_at >= ?", sp.from);
  if (/^\d{4}-\d{2}-\d{2}$/.test(sp.to || "")) add("s.registered_at <= ?", sp.to);
  if (sp.tg === "1") where.push("s.telegram_chat_id<>''");
  if (sp.tg === "0") where.push("s.telegram_chat_id=''");
  const payExpr = `CASE
      WHEN EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id=s.id AND e.plan='FREE') AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.student_id=s.id AND NOT i.cancelled) THEN 'FREE'
      WHEN NOT EXISTS (SELECT 1 FROM invoices i WHERE i.student_id=s.id AND NOT i.cancelled) THEN 'NONE'
      WHEN EXISTS (SELECT 1 FROM invoices i WHERE i.student_id=s.id AND NOT i.cancelled AND i.kind='MONTHLY' AND i.amount-i.discount > COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id=i.id),0)) THEN 'MONTHLY'
      WHEN EXISTS (SELECT 1 FROM invoices i WHERE i.student_id=s.id AND NOT i.cancelled AND i.amount-i.discount > COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id=i.id),0)) THEN 'OWING'
      ELSE 'PAID' END`;
  if (sp.pay && OPTIONS.payStatus[sp.pay]) add(`(${payExpr}) = ?`, sp.pay);
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const all = sp.all === "1";
  const page = all ? 1 : Math.max(1, Number(sp.page) || 1);
  const [{ n }] = await sql<{ n: number }>(`SELECT COUNT(*)::int AS n FROM students s ${w}`, v);
  const rows = await sql<any>(
    `SELECT s.*, (${payExpr}) AS pay,
       (SELECT string_agg(c.name, ', ') FROM enrollments e JOIN classes c ON c.id=e.class_id WHERE e.student_id=s.id AND e.status='STUDYING') AS classes
     FROM students s ${w} ORDER BY s.id DESC ${all ? "LIMIT 5000" : `LIMIT ${PAGE} OFFSET ${(page - 1) * PAGE}`}`, v
  );
  const pages = all ? 1 : Math.max(1, Math.ceil(n / PAGE));
  const qs = (extra: Record<string, string | number>) => {
    const p = new URLSearchParams();
    for (const k of ["q", "status", "pay", "class", "from", "to", "tg"]) if (sp[k]) p.set(k, sp[k]);
    for (const [k, val] of Object.entries(extra)) p.set(k, String(val));
    return `/students?${p}`;
  };

  return (
    <div>
      <PageHeader title="សិស្ស" sub={`🎓 គ្រប់គ្រងសិស្ស · សរុប ${stats.total} នាក់ (កំពុងសិក្សា ${stats.active})`}>
        <ExportBar target="students-table" filename="Students" title="បញ្ជីសិស្ស" landscape />
        <Link href="/students/new" className={btnPrimary}>＋ បន្ថែមសិស្សថ្មី</Link>
      </PageHeader>
      <Flash sp={sp} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="សិស្សថ្មីថ្ងៃនេះ" value={stats.today} icon="🆕" tone="green" />
        <Stat label="សិស្សថ្មីសប្តាហ៍នេះ" value={stats.week} icon="📅" tone="blue" />
        <Stat label="សិស្សថ្មីខែនេះ" value={stats.month} icon="🗓️" tone="violet" />
        <Stat label="បានភ្ជាប់ Telegram" value={`${stats.tg} / ${stats.total}`} icon="✈️" tone="blue" href="/students?tg=0" />
      </div>
      <Card>
        <form className="mb-3 grid gap-2 md:grid-cols-4 lg:grid-cols-8">
          <input name="q" defaultValue={sp.q} placeholder="ស្វែងរក កូដ ឈ្មោះ ទូរស័ព្ទ..." className={`${input} lg:col-span-2`} />
          <input type="date" name="from" defaultValue={sp.from} title="ចុះឈ្មោះពីថ្ងៃ" className={input} />
          <input type="date" name="to" defaultValue={sp.to} title="ដល់ថ្ងៃ" className={input} />
          <select name="status" defaultValue={sp.status || ""} className={input}>
            <option value="">ស្ថានភាពសិក្សា: ទាំងអស់</option>
            {optionList("studentStatus").map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select name="pay" defaultValue={sp.pay || ""} className={input}>
            <option value="">ស្ថានភាពបង់ប្រាក់: ទាំងអស់</option>
            {optionList("payStatus").map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select name="class" defaultValue={sp.class || ""} className={input}>
            <option value="">គ្រប់ថ្នាក់</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <div className="flex gap-2">
            <button className={btnGhost}>🔍 ត្រង</button>
            <Link href="/students" className={btnGhost}>✕</Link>
          </div>
        </form>
        {!all && pages > 1 && <Link href={qs({ all: 1 })} className="mb-2 inline-block text-xs text-sky-300">បង្ហាញទាំងអស់ ({n}) ដើម្បី Print / Excel</Link>}
        <div className="overflow-x-auto" id="students-table">
          <ReportHeader title="បញ្ជីសិស្ស" sub={`សរុប ${n} នាក់`} />
          <table className="w-full">
            <thead className="border-b border-white/10"><tr>
              <th className={th}>#</th><th className={th}>កូដសិស្ស</th><th className={th}>ឈ្មោះ</th><th className={th}>ភេទ</th><th className={th}>លេខទូរស័ព្ទ</th>
              <th className={th}>អាសយដ្ឋាន</th><th className={th}>ថ្នាក់</th><th className={th}>ស្ថានភាពសិក្សា</th><th className={th}>ស្ថានភាពបង់ប្រាក់</th><th className={th}>ថ្ងៃចុះឈ្មោះ</th><th className={`${th} no-export`}>TG</th>
            </tr></thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((s, i) => (
                <tr key={s.id} className="hover:bg-white/[0.03]">
                  <td className={`${td} text-slate-500`}>{(page - 1) * PAGE + i + 1}</td>
                  <td className={td}>{s.code}</td>
                  <td className={td}>
                    <Link href={`/students/${s.id}`} className="flex items-center gap-2 text-sky-300 hover:underline">
                      {s.photo ? <img src={s.photo} alt="" className="no-export h-7 w-7 rounded-full object-cover" /> : <span className="no-export grid h-7 w-7 place-items-center rounded-full bg-white/10 text-[10px] text-slate-300">{(s.name_en || s.name_kh).slice(0, 2)}</span>}
                      {s.name_kh}
                    </Link>
                  </td>
                  <td className={td}>{OPTIONS.gender[s.gender]?.[0]}</td>
                  <td className={td}>{s.phone}</td>
                  <td className={td}>{s.address}</td>
                  <td className={`${td} max-w-[220px] truncate text-xs`} title={s.classes}>{s.classes || "-"}</td>
                  <td className={td}><Badge value={s.status} options="studentStatus" /></td>
                  <td className={td}><Badge value={s.pay} options="payStatus" /></td>
                  <td className={td}>{date(s.registered_at)}</td>
                  <td className={`${td} no-export`}>{s.telegram_chat_id ? "✈️" : <span className="text-slate-600">–</span>}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={11} className="py-10 text-center text-sm text-slate-500">មិនមានទិន្នន័យ</td></tr>}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <div className="mt-3 flex items-center justify-between text-sm text-slate-400">
            <span>ទំព័រ {page} នៃ {pages}</span>
            <div className="flex gap-2">
              {page > 1 && <Link href={qs({ page: page - 1 })} className={btnGhost}>មុន</Link>}
              {page < pages && <Link href={qs({ page: page + 1 })} className={btnGhost}>បន្ទាប់</Link>}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
