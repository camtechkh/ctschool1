import Link from "next/link";
import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { Card, PageHeader, btnGhost, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";

export default async function TeacherReports({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.month || "") ? sp.month : todayISO().slice(0, 7);
  const from = `${month}-01`;
  const rows = await sql<any>(
    `SELECT t.id AS tid, t.name AS teacher, c.id, c.name AS class_name, c.days, c.start_time, c.end_time,
       (SELECT COUNT(*) FROM enrollments e WHERE e.class_id=c.id AND e.status='STUDYING')::int AS students,
       (SELECT COUNT(*) FROM enrollments e WHERE e.class_id=c.id AND date_trunc('month', e.enrolled_at)=date_trunc('month', $1::date))::int AS new_students,
       (SELECT COUNT(DISTINCT a.att_date) FROM attendance a WHERE a.class_id=c.id AND date_trunc('month', a.att_date)=date_trunc('month', $1::date))::int AS days_taken,
       (SELECT ROUND(100.0*COUNT(*) FILTER (WHERE a.status IN ('P','L'))/NULLIF(COUNT(*),0)) FROM attendance a WHERE a.class_id=c.id AND date_trunc('month', a.att_date)=date_trunc('month', $1::date)) AS rate
     FROM teachers t JOIN classes c ON c.teacher_id=t.id AND c.status='RUNNING' WHERE t.status='ACTIVE' ORDER BY t.name, c.name`, [from]
  );
  const missing = [...new Set(rows.filter((r) => r.days_taken === 0).map((r) => r.teacher))];
  return (
    <div>
      <PageHeader title="របាយការណ៍ពីគ្រូ" sub={`👩‍🏫 តារាងវត្តមាន និងសិស្សថ្មីប្រចាំខែ តាមគ្រូ · ${month}`}>
        <ExportBar target="tr-table" filename={`Teacher_Report_${month}`} title={`របាយការណ៍ពីគ្រូ ${month}`} landscape />
      </PageHeader>
      <form className="mb-4 flex items-center gap-2 print:hidden">
        <input type="month" name="month" defaultValue={month} className={`${input} !w-auto`} />
        <button className={btnGhost}>បង្ហាញ</button>
      </form>
      {missing.length > 0 && (
        <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-300">
          គ្រូដែលមិនទាន់កត់ត្រាវត្តមានក្នុងខែនេះ ({missing.length}): {missing.join(", ")}
        </div>
      )}
      <Card>
        <div className="overflow-x-auto" id="tr-table">
          <ReportHeader title="របាយការណ៍ពីគ្រូប្រចាំខែ" sub={month} />
          <table className="w-full"><thead className="border-b border-white/10"><tr>
            <th className={th}>គ្រូ</th><th className={th}>ថ្នាក់</th><th className={th}>កាលវិភាគ</th><th className={th}>សិស្ស</th><th className={th}>សិស្សថ្មីខែនេះ</th><th className={th}>ថ្ងៃកត់ត្រាវត្តមាន</th><th className={th}>អត្រាវត្តមាន</th><th className={`${th} no-export`}></th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td className={td}>{i === 0 || rows[i - 1].tid !== r.tid ? r.teacher : ""}</td>
                  <td className={td}>{r.class_name}</td><td className={`${td} text-xs`}>{r.days} {r.start_time}{r.end_time && `–${r.end_time}`}</td>
                  <td className={td}>{r.students}</td><td className={td}>{r.new_students}</td>
                  <td className={td}><span className={r.days_taken ? "" : "text-amber-300"}>{r.days_taken}</span></td>
                  <td className={td}>{r.rate != null ? `${r.rate}%` : "-"}</td>
                  <td className={`${td} no-export`}><Link href={`/attendance?class=${r.id}&month=${month}`} className="text-xs text-sky-300">មើលវត្តមាន</Link></td>
                </tr>
              ))}
            </tbody></table>
        </div>
      </Card>
    </div>
  );
}
