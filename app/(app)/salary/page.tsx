import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { money, todayISO } from "@/lib/format";
import { optionList, OPTIONS } from "@/lib/options";
import { paySalary, undoSalary } from "@/lib/actions2";
import { Card, Flash, PageHeader, btnGhost, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";
import ConfirmButton from "@/components/ConfirmButton";

export default async function Salary({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireSession(["ADMIN", "ACCOUNTANT"]);
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.month || "") ? sp.month : todayISO().slice(0, 7);
  const people = await sql<any>(
    `SELECT 'TEACHER' AS type, t.id, t.code, t.name, t.subject AS position, t.salary_type, t.salary::float AS salary,
       (SELECT COUNT(*) FROM classes c WHERE c.teacher_id=t.id AND c.status='RUNNING')::int AS classes,
       (SELECT COUNT(*) FROM staff_attendance a WHERE a.person_type='TEACHER' AND a.person_id=t.id AND to_char(a.att_date,'YYYY-MM')=$1 AND a.status IN ('P','L'))::int AS work_days,
       (SELECT COUNT(*) FROM staff_attendance a WHERE a.person_type='TEACHER' AND a.person_id=t.id AND to_char(a.att_date,'YYYY-MM')=$1 AND a.status='A')::int AS absent_days, sp.id AS sp_id, sp.amount::float AS paid, sp.paid_at
     FROM teachers t LEFT JOIN salary_payments sp ON sp.person_type='TEACHER' AND sp.person_id=t.id AND sp.month=$1 WHERE t.status='ACTIVE'
     UNION ALL
     SELECT 'STAFF', st.id, st.code, st.name, st.position, 'FIXED', st.salary::float, NULL,
       (SELECT COUNT(*) FROM staff_attendance a WHERE a.person_type='STAFF' AND a.person_id=st.id AND to_char(a.att_date,'YYYY-MM')=$1 AND a.status IN ('P','L'))::int,
       (SELECT COUNT(*) FROM staff_attendance a WHERE a.person_type='STAFF' AND a.person_id=st.id AND to_char(a.att_date,'YYYY-MM')=$1 AND a.status='A')::int, sp.id, sp.amount::float, sp.paid_at
     FROM staff st LEFT JOIN salary_payments sp ON sp.person_type='STAFF' AND sp.person_id=st.id AND sp.month=$1 WHERE st.status='ACTIVE'
     ORDER BY 1 DESC, 3`, [month]
  );
  const total = people.reduce((a, p) => a + p.salary, 0), paid = people.reduce((a, p) => a + (p.paid || 0), 0);
  return (
    <div>
      <PageHeader title="របាយការណ៍ប្រាក់ខែ" sub={`👩‍🏫 គ្រូ និងបុគ្គលិក · ខែ ${month}`}>
        <ExportBar target="sal-table" filename={`Salary_${month}`} title={`របាយការណ៍ប្រាក់ខែ ${month}`} landscape />
      </PageHeader>
      <Flash sp={sp} />
      <form className="mb-4 flex items-center gap-2 print:hidden">
        <input type="month" name="month" defaultValue={month} className={`${input} !w-auto`} />
        <button className={btnGhost}>បង្ហាញ</button>
        <span className="text-sm text-slate-400">សរុបត្រូវបើក {money(total)} · បានបើក {money(paid)} · នៅសល់ {money(total - paid)}</span>
      </form>
      <Card>
        <div className="overflow-x-auto" id="sal-table">
          <ReportHeader title="របាយការណ៍ប្រាក់ខែ" sub={`ខែ ${month}`} />
          <table className="w-full"><thead className="border-b border-white/10"><tr>
            <th className={th}>#</th><th className={th}>ប្រភេទ</th><th className={th}>កូដ</th><th className={th}>ឈ្មោះ</th><th className={th}>តួនាទី / មុខវិជ្ជា</th><th className={th}>ថ្នាក់</th><th className={th}>ថ្ងៃធ្វើការ</th><th className={th}>អវត្តមាន</th><th className={th}>ប្រភេទប្រាក់ខែ</th>
            <th className={`${th} text-right`}>ប្រាក់ខែ</th><th className={th}>ស្ថានភាព</th><th className={`${th} no-export`}>បើកប្រាក់ខែ</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {people.map((p, i) => (
                <tr key={p.type + p.id}>
                  <td className={`${td} text-slate-500`}>{i + 1}</td><td className={td}>{p.type === "TEACHER" ? "គ្រូ" : "បុគ្គលិក"}</td><td className={td}>{p.code}</td>
                  <td className={td}>{p.name}</td><td className={td}>{p.position || "-"}</td><td className={td}>{p.classes ?? "-"}</td><td className={td}>{p.work_days}</td><td className={`${td} ${p.absent_days ? "text-rose-300" : ""}`}>{p.absent_days}</td>
                  <td className={td}>{OPTIONS.salaryType[p.salary_type]?.[0]}</td><td className={`${td} text-right`}>{money(p.salary)}</td>
                  <td className={td}>{p.sp_id ? <span className="text-emerald-300">✓ បានបើក {money(p.paid)}</span> : <span className="text-amber-300">មិនទាន់បើក</span>}</td>
                  <td className={`${td} no-export`}>
                    {p.sp_id ? (s.role === "ADMIN" && (
                      <form action={undoSalary.bind(null, p.sp_id, month)}><ConfirmButton message="លុបការបើកប្រាក់ខែនេះ (និងចំណាយ)?" className="text-xs text-rose-300">លុប</ConfirmButton></form>
                    )) : (
                      <form action={paySalary.bind(null, p.type, p.id, month)} className="flex items-center gap-1">
                        <input name="amount" type="number" step="any" defaultValue={p.salary} className={`${input} !w-24 py-1 text-xs`} />
                        <select name="method" className={`${input} !w-auto py-1 text-xs`}>{optionList("method").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                        <button className="rounded bg-brand-500 px-2 py-1 text-xs text-white">💵 បើក</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-white/20 font-semibold"><td colSpan={9} className={td}>សរុប</td><td className={`${td} text-right`}>{money(total)}</td><td className={td}>{money(paid)}</td><td className={`${td} no-export`}></td></tr>
            </tbody></table>
        </div>
      </Card>
    </div>
  );
}
