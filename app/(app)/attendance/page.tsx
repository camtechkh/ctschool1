import Link from "next/link";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { Card, Flash, PageHeader, btnGhost, input } from "@/components/ui";
import AttendanceGrid from "./AttendanceGrid";

const shiftOf = (t?: string) => {
  if (!t) return "មិនទាន់មានម៉ោង";
  const h = Number(t.slice(0, 2));
  return h < 12 ? "វេនព្រឹក" : h < 17 ? "វេនរសៀល" : "វេនល្ងាច";
};
const KH_DOW = ["អា", "ច", "អ", "ពុ", "ព្រ", "សុ", "ស"];

export default async function AttendancePage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireSession();
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.month || "") ? sp.month : todayISO().slice(0, 7);
  const weekend = sp.weekend === "1";
  const inactive = sp.inactive === "1";
  const shift = sp.shift || "";
  let classes = await sql<any>(
    `SELECT c.id, c.name, c.start_time, c.end_time, c.days, t.name AS teacher FROM classes c LEFT JOIN teachers t ON t.id=c.teacher_id
     WHERE c.status<>'DONE' ORDER BY c.start_time NULLS LAST, c.name`
  );
  const shifts = [...new Set(classes.map((c) => `${shiftOf(c.start_time)} · ${c.start_time || ""}${c.end_time ? " - " + c.end_time : ""}`))];
  if (shift) classes = classes.filter((c) => `${shiftOf(c.start_time)} · ${c.start_time || ""}${c.end_time ? " - " + c.end_time : ""}` === shift);
  const classId = Number(sp.class || 0);
  const cls = classId ? await one<any>("SELECT c.*, t.name AS teacher FROM classes c LEFT JOIN teachers t ON t.id=c.teacher_id WHERE c.id=$1", [classId]) : null;
  const set = await one<any>("SELECT notify_absent, telegram_bot_token FROM settings WHERE id=1");

  // days of month
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days: { iso: string; d: number; dow: string; weekend: boolean }[] = [];
  for (let d = 1; d <= last; d++) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    const we = dt.getUTCDay() === 0 || dt.getUTCDay() === 6;
    if (!weekend && we) continue;
    days.push({ iso: dt.toISOString().slice(0, 10), d, dow: KH_DOW[dt.getUTCDay()], weekend: we });
  }
  const students = cls ? await sql<any>(
    `SELECT s.id, s.code, s.name_kh, s.telegram_chat_id, e.status FROM enrollments e JOIN students s ON s.id=e.student_id
     WHERE e.class_id=$1 ${inactive ? "" : "AND e.status='STUDYING'"} ORDER BY s.name_kh`, [classId]
  ) : [];
  const att = cls ? await sql<any>(
    "SELECT student_id, att_date, status FROM attendance WHERE class_id=$1 AND att_date BETWEEN $2 AND $3",
    [classId, `${month}-01`, `${month}-${String(last).padStart(2, "0")}`]
  ) : [];
  const map: Record<string, string> = {};
  for (const a of att) map[`${a.student_id}|${a.att_date}`] = a.status;
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ month, ...(shift ? { shift } : {}), ...(weekend ? { weekend: "1" } : {}), ...(inactive ? { inactive: "1" } : {}), ...(classId ? { class: String(classId) } : {}), ...extra });
    return `/attendance?${p}`;
  };
  void s;
  return (
    <div>
      <PageHeader title="តារាងវត្តមាន" sub="🗓️ ជ្រើសរើសវេន/ម៉ោង និងថ្នាក់ ដើម្បីកត់ត្រា ឬមើលវត្តមានសិស្សតាមខែ">
        <Link href={`/attendance/all?month=${month}`} className={btnGhost}>🗜️ រូបភាពគ្រប់ថ្នាក់ (ZIP)</Link>
        <Link href="/attendance/report" className={btnGhost}>📊 របាយការណ៍វត្តមាន</Link>
      </PageHeader>
      <Flash sp={sp} />
      <Card className="mb-4 print:hidden">
        <form className="grid gap-2 md:grid-cols-5">
          <select name="shift" defaultValue={shift} className={input}>
            <option value="">វេន / ម៉ោង: គ្រប់វេន</option>
            {shifts.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          <select name="class" defaultValue={classId || ""} className={`${input} md:col-span-2`}>
            <option value="">-- ជ្រើសរើសថ្នាក់ --</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input type="month" name="month" defaultValue={month} className={input} />
          <button className={btnGhost}>🔍 បង្ហាញ</button>
          <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" name="weekend" value="1" defaultChecked={weekend} /> បង្ហាញថ្ងៃសៅរ៍ - អាទិត្យផង</label>
          <label className="flex items-center gap-2 text-sm text-slate-300 md:col-span-2"><input type="checkbox" name="inactive" value="1" defaultChecked={inactive} /> បង្ហាញសិស្សដែលបញ្ចប់ / ឈប់រៀនផង</label>
        </form>
        {!cls && (
          <div className="mt-4 grid gap-2 md:grid-cols-3">
            {classes.map((c) => (
              <Link key={c.id} href={qs({ class: String(c.id) })} className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300 hover:bg-white/5">
                {c.name}<div className="text-xs text-slate-500">{c.teacher || "-"}</div>
              </Link>
            ))}
          </div>
        )}
      </Card>
      {cls && (
        <AttendanceGrid
          classId={classId} month={month} days={days} students={students} initial={map}
          title={cls.name} sub={`គ្រូ: ${cls.teacher || "-"} · ${cls.days || ""} ${cls.start_time || ""}${cls.end_time ? "–" + cls.end_time : ""} · ខែ ${month}`}
          today={todayISO()} canNotify={!!set?.telegram_bot_token} notifyDefault={!!set?.notify_absent}
        />
      )}
    </div>
  );
}
