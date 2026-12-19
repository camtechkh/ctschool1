import Link from "next/link";
import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { todayISO, monthStartISO, date } from "@/lib/format";
import { Card, PageHeader, btnGhost, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";

export default async function AttendanceReport({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const sp = await searchParams;
  const ok = (s?: string) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
  const from = ok(sp.from) ? sp.from : monthStartISO();
  const to = ok(sp.to) ? sp.to : todayISO();
  const classId = Number(sp.class || 0);
  const classes = await sql<any>("SELECT id, name FROM classes ORDER BY status DESC, name");
  const rows = await sql<any>(
    `SELECT s.id, s.code, s.name_kh, c.name AS class_name,
       COUNT(*) FILTER (WHERE a.status='P') AS p, COUNT(*) FILTER (WHERE a.status='L') AS l,
       COUNT(*) FILTER (WHERE a.status='E') AS e, COUNT(*) FILTER (WHERE a.status='A') AS a, COUNT(*) AS total
     FROM attendance a JOIN students s ON s.id=a.student_id JOIN classes c ON c.id=a.class_id
     WHERE a.att_date BETWEEN $1 AND $2 AND ($3::int = 0 OR a.class_id=$3)
     GROUP BY s.id, c.name ORDER BY c.name, s.name_kh`, [from, to, classId]
  );
  return (
    <div>
      <PageHeader title="របាយការណ៍វត្តមាន" sub={`🗓️ ${date(from)} → ${date(to)}`}>
        <ExportBar target="att-report" filename="Attendance_Report" title="របាយការណ៍វត្តមាន" />
        <Link href="/attendance" className={btnGhost}>តារាងវត្តមាន</Link>
      </PageHeader>
      <Card>
        <form className="mb-4 flex flex-wrap gap-2 print:hidden">
          <input type="date" name="from" defaultValue={from} className={`${input} !w-auto`} />
          <input type="date" name="to" defaultValue={to} className={`${input} !w-auto`} />
          <select name="class" defaultValue={classId || ""} className={`${input} !w-auto`}>
            <option value="">គ្រប់ថ្នាក់</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button className={btnGhost}>🔍 បង្ហាញ</button>
        </form>
        <div className="overflow-x-auto" id="att-report">
          <ReportHeader title="របាយការណ៍វត្តមាន" sub={`${date(from)} → ${date(to)}`} />
          <table className="w-full"><thead className="border-b border-white/10"><tr>
            <th className={th}>កូដ</th><th className={th}>ឈ្មោះ</th><th className={th}>ថ្នាក់</th><th className={th}>វត្តមាន</th><th className={th}>យឺត</th><th className={th}>ច្បាប់</th><th className={th}>អវត្តមាន</th><th className={th}>អត្រា</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((r, i) => {
                const rate = Math.round((100 * (Number(r.p) + Number(r.l))) / Number(r.total));
                return (
                  <tr key={i}><td className={td}>{r.code}</td><td className={td}>{r.name_kh}</td><td className={td}>{r.class_name}</td>
                    <td className={`${td} text-emerald-300`}>{r.p}</td><td className={`${td} text-amber-300`}>{r.l}</td><td className={`${td} text-sky-300`}>{r.e}</td><td className={`${td} text-rose-300`}>{r.a}</td>
                    <td className={td}><span className={rate < 80 ? "text-rose-300" : "text-emerald-300"}>{rate}%</span></td></tr>
                );
              })}
              {!rows.length && <tr><td colSpan={8} className="py-8 text-center text-sm text-slate-500">មិនមានទិន្នន័យ</td></tr>}
            </tbody></table>
        </div>
      </Card>
    </div>
  );
}
