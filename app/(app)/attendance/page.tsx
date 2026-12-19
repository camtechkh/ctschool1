import Link from "next/link";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { saveAttendance } from "@/lib/actions";
import { todayISO, date } from "@/lib/format";
import { OPTIONS } from "@/lib/options";
import { Card, Flash, PageHeader, btnGhost, btnPrimary, input, th, td } from "@/components/ui";

export default async function AttendancePage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const sp = await searchParams;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.date || "") ? sp.date : todayISO();
  const classes = await sql<any>(
    `SELECT c.id, c.name, (SELECT COUNT(*) FROM attendance a WHERE a.class_id=c.id AND a.att_date=$1) AS marked,
      (SELECT COUNT(*) FROM enrollments e WHERE e.class_id=c.id) AS size
     FROM classes c WHERE c.status='RUNNING' ORDER BY c.name`, [day]
  );
  const classId = Number(sp.class || 0);
  const cls = classId ? await one<any>("SELECT id, name, schedule FROM classes WHERE id=$1", [classId]) : null;
  const students = cls
    ? await sql<any>(
        `SELECT s.id, s.code, s.name_kh, a.status FROM enrollments e JOIN students s ON s.id=e.student_id
         LEFT JOIN attendance a ON a.student_id=s.id AND a.class_id=e.class_id AND a.att_date=$2
         WHERE e.class_id=$1 ORDER BY s.name_kh`, [classId, day]
      )
    : [];
  const statuses = Object.entries(OPTIONS.attendance);
  const PICK: Record<string, string> = {
    P: "peer-checked:bg-emerald-500/25 peer-checked:text-emerald-200 peer-checked:ring-emerald-400",
    L: "peer-checked:bg-amber-500/25 peer-checked:text-amber-200 peer-checked:ring-amber-400",
    E: "peer-checked:bg-sky-500/25 peer-checked:text-sky-200 peer-checked:ring-sky-400",
    A: "peer-checked:bg-rose-500/25 peer-checked:text-rose-200 peer-checked:ring-rose-400",
  };
  return (
    <div>
      <PageHeader title="ស្រង់វត្តមាន" sub="🗓️ គ្រប់គ្រងវត្តមាន · Attendance">
        <Link href="/attendance/report" className={btnGhost}>📊 របាយការណ៍</Link>
      </PageHeader>
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="ជ្រើសថ្នាក់">
          <form className="mb-3 flex gap-2">
            {classId > 0 && <input type="hidden" name="class" value={classId} />}
            <input type="date" name="date" defaultValue={day} className={input} />
            <button className={btnGhost}>ប្តូរ</button>
          </form>
          <div className="space-y-1">
            {classes.map((c) => (
              <Link key={c.id} href={`/attendance?class=${c.id}&date=${day}`}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${c.id === classId ? "bg-brand-500/20 text-white" : "text-slate-300 hover:bg-white/5"}`}>
                <span className="truncate">{c.name}</span>
                <span className={`ml-2 shrink-0 text-xs ${Number(c.marked) > 0 ? "text-emerald-300" : "text-slate-500"}`}>{Number(c.marked) > 0 ? "✓ " : ""}{c.marked}/{c.size}</span>
              </Link>
            ))}
          </div>
        </Card>
        <Card title={cls ? `${cls.name} · ${date(day)}` : "សូមជ្រើសថ្នាក់នៅខាងឆ្វេង"} className="lg:col-span-2">
          {cls && (
            <form action={saveAttendance.bind(null, classId, day)}>
              <div className="overflow-x-auto">
                <table className="w-full"><thead><tr><th className={th}>#</th><th className={th}>កូដ</th><th className={th}>ឈ្មោះ</th><th className={th}>ស្ថានភាព</th></tr></thead>
                  <tbody className="divide-y divide-white/5">
                    {students.map((s, i) => (
                      <tr key={s.id}>
                        <td className={`${td} text-slate-500`}>{i + 1}</td><td className={td}>{s.code}</td><td className={td}>{s.name_kh}</td>
                        <td className={td}>
                          <div className="flex flex-wrap gap-1">
                            {statuses.map(([v, [l]]) => (
                              <label key={v} className="cursor-pointer">
                                <input type="radio" name={`s_${s.id}`} value={v} defaultChecked={(s.status || "P") === v} className="peer sr-only" />
                                <span className={`inline-block rounded-full px-2.5 py-1 text-xs text-slate-400 ring-1 ring-white/10 ${PICK[v]}`}>{l}</span>
                              </label>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!students.length && <tr><td colSpan={4} className="py-8 text-center text-sm text-slate-500">ថ្នាក់នេះមិនទាន់មានសិស្ស</td></tr>}
                  </tbody></table>
              </div>
              {students.length > 0 && <button className={`${btnPrimary} mt-4`}>💾 រក្សាទុកវត្តមាន</button>}
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
