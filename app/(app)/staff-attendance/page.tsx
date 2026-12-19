import Link from "next/link";
import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { saveStaffAttendance } from "@/lib/actions3";
import { Flash, PageHeader, btnGhost, input } from "@/components/ui";
import AttendanceGrid from "../attendance/AttendanceGrid";

const KH_DOW = ["អា", "ច", "អ", "ពុ", "ព្រ", "សុ", "ស"];

export default async function StaffAttendance({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession(["ADMIN", "ACCOUNTANT", "STAFF"]);
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.month || "") ? sp.month : todayISO().slice(0, 7);
  const weekend = sp.weekend === "1";
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days = [];
  for (let d = 1; d <= last; d++) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    const we = dt.getUTCDay() === 0 || dt.getUTCDay() === 6;
    if (!weekend && we) continue;
    days.push({ iso: dt.toISOString().slice(0, 10), d, dow: KH_DOW[dt.getUTCDay()], weekend: we });
  }
  const people = await sql<any>(
    `SELECT 'T' || id AS id, code, name AS name_kh, 'ACTIVE' AS status, 'គ្រូ' || CASE WHEN subject<>'' THEN ' · ' || subject ELSE '' END AS extra FROM teachers WHERE status='ACTIVE'
     UNION ALL SELECT 'S' || id, code, name, 'ACTIVE', position FROM staff WHERE status='ACTIVE' ORDER BY 1 DESC, 2`
  );
  const att = await sql<any>(
    "SELECT person_type, person_id, att_date, status FROM staff_attendance WHERE att_date BETWEEN $1 AND $2",
    [`${month}-01`, `${month}-${String(last).padStart(2, "0")}`]
  );
  const map: Record<string, string> = {};
  for (const a of att) map[`${a.person_type === "TEACHER" ? "T" : "S"}${a.person_id}|${a.att_date}`] = a.status;
  return (
    <div>
      <PageHeader title="កត់ត្រាវត្តមានបុគ្គលិក និងគ្រូ" sub="🏛️ គ្រប់គ្រងរដ្ឋបាល · វត្តមានប្រចាំខែ (ប្រើសម្រាប់គណនាប្រាក់ខែ)">
        <Link href="/salary" className={btnGhost}>💵 របាយការណ៍ប្រាក់ខែ</Link>
      </PageHeader>
      <Flash sp={sp} />
      <form className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
        <input type="month" name="month" defaultValue={month} className={`${input} !w-auto`} />
        <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" name="weekend" value="1" defaultChecked={weekend} /> បង្ហាញថ្ងៃសៅរ៍ - អាទិត្យផង</label>
        <button className={btnGhost}>បង្ហាញ</button>
      </form>
      <AttendanceGrid
        month={month} days={days} students={people} initial={map} title="វត្តមានបុគ្គលិក និងគ្រូ" sub={`ខែ ${month}`}
        today={todayISO()} canNotify={false} notifyDefault={false} action={saveStaffAttendance.bind(null, month)} nameLabel="ឈ្មោះ / តួនាទី" filename={`Staff_Attendance_${month}`}
      />
    </div>
  );
}
