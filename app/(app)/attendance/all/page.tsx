import Link from "next/link";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { PageHeader, btnGhost, input } from "@/components/ui";
import ZipButton from "./ZipButton";

const KH_DOW = ["អា", "ច", "អ", "ពុ", "ព្រ", "សុ", "ស"];
const COLOR: Record<string, string> = { P: "#d1fae5", A: "#fecaca", L: "#fde68a", E: "#bae6fd" };
const LABEL: Record<string, string> = { P: "✓", A: "A", L: "L", E: "E" };

export default async function AllClassesAttendance({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.month || "") ? sp.month : todayISO().slice(0, 7);
  const weekend = sp.weekend === "1";
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days: { iso: string; d: number; dow: string }[] = [];
  for (let d = 1; d <= last; d++) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (!weekend && (dt.getUTCDay() === 0 || dt.getUTCDay() === 6)) continue;
    days.push({ iso: dt.toISOString().slice(0, 10), d, dow: KH_DOW[dt.getUTCDay()] });
  }
  const school = await one<any>("SELECT school_name FROM settings WHERE id=1");
  const classes = await sql<any>(
    `SELECT c.id, c.name, c.code, c.days, c.start_time, c.end_time, t.name AS teacher FROM classes c LEFT JOIN teachers t ON t.id=c.teacher_id
     WHERE c.status='RUNNING' ORDER BY c.start_time NULLS LAST, c.name`
  );
  const studs = await sql<any>(
    "SELECT e.class_id, s.id, s.name_kh FROM enrollments e JOIN students s ON s.id=e.student_id WHERE e.status='STUDYING' ORDER BY s.name_kh"
  );
  const att = await sql<any>(
    "SELECT class_id, student_id, att_date, status FROM attendance WHERE att_date BETWEEN $1 AND $2",
    [`${month}-01`, `${month}-${String(last).padStart(2, "0")}`]
  );
  const map = new Map(att.map((a) => [`${a.class_id}|${a.student_id}|${a.att_date}`, a.status]));
  const cell: React.CSSProperties = { border: "1px solid #cbd5e1", padding: "2px 3px", textAlign: "center", fontSize: 11 };
  return (
    <div>
      <div className="print:hidden">
        <PageHeader title="រូបភាពវត្តមានគ្រប់ថ្នាក់" sub={`🗓️ ខែ ${month} · ${classes.length} ថ្នាក់កំពុងដំណើរការ`}>
          <Link href="/attendance" className={btnGhost}>← តារាងវត្តមាន</Link>
          <ZipButton filename={`Attendance_All_${month}`} />
        </PageHeader>
        <form className="mb-4 flex flex-wrap items-center gap-3">
          <input type="month" name="month" defaultValue={month} className={`${input} !w-auto`} />
          <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" name="weekend" value="1" defaultChecked={weekend} /> បង្ហាញថ្ងៃសៅរ៍ - អាទិត្យផង</label>
          <button className={btnGhost}>បង្ហាញ</button>
        </form>
      </div>
      <div className="space-y-6">
        {classes.map((c) => {
          const list = studs.filter((s) => s.class_id === c.id);
          return (
            <div key={c.id} data-sheet={c.code || c.name} style={{ background: "#fff", color: "#111", padding: 14, borderRadius: 8, overflowX: "auto", breakInside: "avoid" }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{school?.school_name} — តារាងវត្តមាន ខែ {month}</div>
              <div style={{ fontSize: 13, marginBottom: 6 }}>{c.name} · គ្រូ: {c.teacher || "-"} · {c.days} {c.start_time}{c.end_time && `–${c.end_time}`}</div>
              <table style={{ borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={cell}>#</th><th style={{ ...cell, textAlign: "left", minWidth: 130 }}>ឈ្មោះ</th>
                    {days.map((d) => <th key={d.iso} style={{ ...cell, minWidth: 20 }}><div style={{ fontWeight: 400 }}>{d.dow}</div>{d.d}</th>)}
                    <th style={cell}>P</th><th style={cell}>A</th><th style={cell}>L</th><th style={cell}>E</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((s, i) => {
                    const cnt: Record<string, number> = { P: 0, A: 0, L: 0, E: 0 };
                    return (
                      <tr key={s.id}>
                        <td style={cell}>{i + 1}</td><td style={{ ...cell, textAlign: "left", whiteSpace: "nowrap" }}>{s.name_kh}</td>
                        {days.map((d) => {
                          const v = map.get(`${c.id}|${s.id}|${d.iso}`) as string | undefined;
                          if (v) cnt[v]++;
                          return <td key={d.iso} style={{ ...cell, background: v ? COLOR[v] : undefined }}>{v ? LABEL[v] : ""}</td>;
                        })}
                        <td style={cell}>{cnt.P}</td><td style={cell}>{cnt.A}</td><td style={cell}>{cnt.L}</td><td style={cell}>{cnt.E}</td>
                      </tr>
                    );
                  })}
                  {!list.length && <tr><td style={cell} colSpan={days.length + 6}>មិនមានសិស្ស</td></tr>}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </div>
  );
}
