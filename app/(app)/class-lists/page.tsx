import Link from "next/link";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { date } from "@/lib/format";
import { OPTIONS } from "@/lib/options";
import { Card, PageHeader, btnGhost, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";

export default async function ClassLists({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const sp = await searchParams;
  const classes = await sql<any>(
    `SELECT c.id, c.name, c.code, c.status, (SELECT COUNT(*) FROM enrollments e WHERE e.class_id=c.id AND e.status='STUDYING')::int AS n
     FROM classes c ORDER BY CASE c.status WHEN 'RUNNING' THEN 0 WHEN 'UPCOMING' THEN 1 ELSE 2 END, c.name`
  );
  const classId = Number(sp.class || 0);
  const showAll = sp.inactive === "1";
  const cls = classId ? await one<any>(
    `SELECT c.*, co.name AS course, t.name AS teacher FROM classes c JOIN courses co ON co.id=c.course_id LEFT JOIN teachers t ON t.id=c.teacher_id WHERE c.id=$1`, [classId]
  ) : null;
  const school = await one<any>("SELECT school_name, school_name_en, logo, academic_year FROM settings WHERE id=1");
  const rows = cls ? await sql<any>(
    `SELECT s.code, s.name_kh, s.name_en, s.gender, s.dob, s.phone, s.parent_phone, e.status
     FROM enrollments e JOIN students s ON s.id=e.student_id WHERE e.class_id=$1 ${showAll ? "" : "AND e.status='STUDYING'"} ORDER BY s.name_kh`, [classId]
  ) : [];
  const female = rows.filter((r) => r.gender === "F").length;
  return (
    <div>
      <PageHeader title="បញ្ជីសិស្សតាមថ្នាក់" sub="📚 គ្រប់គ្រងការសិក្សា · Class student list">
        {cls && <ExportBar target="class-list" filename={`Class_${cls.code || cls.id}`} title={`បញ្ជីសិស្ស ${cls.name}`} />}
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-4">
        <Card title="ជ្រើសថ្នាក់" className="print:hidden">
          <div className="max-h-[70vh] space-y-1 overflow-y-auto">
            {classes.map((c) => (
              <Link key={c.id} href={`/class-lists?class=${c.id}`} className={`flex justify-between rounded-lg px-3 py-2 text-sm ${c.id === classId ? "bg-brand-500/20 text-white" : "text-slate-300 hover:bg-white/5"}`}>
                <span className="truncate">{c.name}</span><span className="ml-2 shrink-0 text-xs text-slate-500">{c.n}</span>
              </Link>
            ))}
          </div>
        </Card>
        <div className="lg:col-span-3">
          {!cls ? <Card><p className="py-10 text-center text-sm text-slate-500">សូមជ្រើសថ្នាក់នៅខាងឆ្វេង</p></Card> : (
            <Card>
              <form className="mb-3 flex items-center gap-2 print:hidden">
                <input type="hidden" name="class" value={classId} />
                <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" name="inactive" value="1" defaultChecked={showAll} /> បង្ហាញសិស្សបញ្ចប់ / ឈប់រៀនផង</label>
                <button className={btnGhost}>បង្ហាញ</button>
              </form>
              <div id="class-list" className="print-area">
                <div className="mb-4 text-center">
                  <div className="flex items-center justify-center gap-3">
                    {school?.logo && <img src={school.logo} alt="" className="h-14 w-14 object-contain" />}
                    <div>
                      <div className="text-lg font-semibold text-white">{school?.school_name}</div>
                      <div className="text-xs text-slate-400">{school?.school_name_en}</div>
                    </div>
                  </div>
                  <div className="mt-3 text-lg font-semibold text-white">បញ្ជីរាយនាមសិស្ស</div>
                  <div className="text-sm text-slate-300">ថ្នាក់: {cls.name} {cls.code && `(${cls.code})`}</div>
                  <div className="text-xs text-slate-400">វគ្គ: {cls.course} · គ្រូ: {cls.teacher || "-"} · {cls.days} {cls.start_time && `${cls.start_time}–${cls.end_time}`} · បន្ទប់: {cls.room || "-"} · ឆ្នាំសិក្សា {school?.academic_year}</div>
                </div>
                <table className="w-full border-collapse">
                  <thead><tr className="border-y border-white/20">
                    <th className={th}>ល.រ</th><th className={th}>កូដសិស្ស</th><th className={th}>គោត្តនាម-នាម</th><th className={th}>ឈ្មោះឡាតាំង</th><th className={th}>ភេទ</th><th className={th}>ថ្ងៃកំណើត</th><th className={th}>ទូរស័ព្ទ</th><th className={th}>ទូរស័ព្ទអាណាព្យាបាល</th>{showAll && <th className={th}>ស្ថានភាព</th>}<th className={th}>ហត្ថលេខា</th>
                  </tr></thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={r.code} className="border-b border-white/10">
                        <td className={td}>{i + 1}</td><td className={td}>{r.code}</td><td className={td}>{r.name_kh}</td><td className={td}>{r.name_en}</td>
                        <td className={td}>{OPTIONS.gender[r.gender]?.[0]}</td><td className={td}>{date(r.dob)}</td><td className={td}>{r.phone}</td><td className={td}>{r.parent_phone}</td>
                        {showAll && <td className={td}>{OPTIONS.enrollStatus[r.status]?.[0]}</td>}<td className={`${td} w-24`}></td>
                      </tr>
                    ))}
                    {!rows.length && <tr><td colSpan={10} className="py-8 text-center text-sm text-slate-500">មិនមានសិស្ស</td></tr>}
                  </tbody>
                </table>
                <div className="mt-3 text-sm text-slate-300">សរុប: <b>{rows.length}</b> នាក់ · ស្រី: <b>{female}</b> នាក់</div>
                <div className="mt-8 grid grid-cols-2 text-center text-sm text-slate-300">
                  <div>គ្រូបន្ទុកថ្នាក់<div className="mt-14">{cls.teacher || "........................"}</div></div>
                  <div>ថ្ងៃទី........ខែ........ឆ្នាំ........<br />នាយកសាលា<div className="mt-10">........................</div></div>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
