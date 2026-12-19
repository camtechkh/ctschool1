import Link from "next/link";
import { notFound } from "next/navigation";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { enrollStudent, unenrollStudent } from "@/lib/actions";
import { sendClassMessage, setEnrollmentStatus } from "@/lib/actions2";
import { optionList } from "@/lib/options";
import { money, date } from "@/lib/format";
import { Badge, Card, Flash, PageHeader, btnGhost, btnPrimary, input, th, td } from "@/components/ui";
import ConfirmButton from "@/components/ConfirmButton";

export default async function ClassPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const id = Number((await params).id);
  const sp = await searchParams;
  const c = await one<any>(
    `SELECT c.*, co.name AS course_name, co.fee, co.hours, t.name AS teacher_name FROM classes c JOIN courses co ON co.id=c.course_id
     LEFT JOIN teachers t ON t.id=c.teacher_id WHERE c.id=$1`, [id]
  );
  if (!c) notFound();
  const students = await sql<any>(
    `SELECT s.id, s.code, s.name_kh, s.gender, s.phone, s.telegram_chat_id, e.enrolled_at, e.status, e.plan,
      (SELECT COUNT(*) FILTER (WHERE a.status IN ('P','L')) FROM attendance a WHERE a.class_id=$1 AND a.student_id=s.id) AS present,
      (SELECT COUNT(*) FROM attendance a WHERE a.class_id=$1 AND a.student_id=s.id) AS total
     FROM enrollments e JOIN students s ON s.id=e.student_id WHERE e.class_id=$1 ORDER BY (e.status='STUDYING') DESC, s.name_kh`, [id]
  );
  const studying = students.filter((s) => s.status === "STUDYING").length;
  const linked = students.filter((s) => s.status === "STUDYING" && s.telegram_chat_id).length;
  const others = await sql<any>(
    `SELECT id, code, name_kh FROM students WHERE status='ACTIVE' AND id NOT IN (SELECT student_id FROM enrollments WHERE class_id=$1) ORDER BY name_kh`, [id]
  );
  const exams = await sql<any>("SELECT id, name, exam_type, exam_date FROM exams WHERE class_id=$1 ORDER BY exam_date", [id]);
  return (
    <div className="space-y-4">
      <PageHeader title={c.name} sub={`📚 គ្រប់គ្រងការសិក្សា · ${c.course_name}`}>
        <Badge value={c.status} options="classStatus" />
        <Link href={`/attendance?class=${id}`} className={btnPrimary}>🗓️ កត់ត្រាវត្តមាន</Link>
        <Link href={`/class-lists?class=${id}`} className={btnGhost}>📋 បញ្ជីសិស្ស (Print)</Link>
        <Link href={`/cards?class=${id}`} className={btnGhost}>🪪 កាត / បណ្ណសរសើរ</Link>
        <Link href={`/r/exams?new=1`} className={btnGhost}>📝 បង្កើតប្រឡង</Link>
        <Link href={`/r/classes?edit=${id}`} className={btnGhost}>✏️ កែប្រែ</Link>
      </PageHeader>
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="ព័ត៌មានថ្នាក់">
          <dl className="space-y-2 text-sm">
            {[["លេខកូដ", c.code || "-"], ["វគ្គសិក្សា", c.course_name], ["គ្រូ", c.teacher_name || "-"], ["ថ្ងៃរៀន", c.days || "-"],
              ["ម៉ោង", c.start_time ? `${c.start_time} – ${c.end_time}` : "-"], ["បន្ទប់", c.room || "-"], ["កំណត់ចំណាំ", c.schedule || "-"],
              ["ថ្ងៃចូលរៀន", date(c.start_date)], ["ថ្ងៃបញ្ចប់", date(c.end_date)], ["ម៉ោងសិក្សា", `${c.hours} ម៉ោង`], ["តម្លៃ", money(c.fee)],
              ["សិស្សក្នុងថ្នាក់", `${studying} / ${c.capacity ?? "-"}`], ["ចុះឈ្មោះថ្មី", c.open_enroll ? "អាចចុះឈ្មោះបាន" : "បិទ"]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3"><dt className="text-slate-400">{k}</dt><dd className="text-right text-slate-200">{v}</dd></div>
            ))}
          </dl>
          <div className="mt-4 border-t border-white/10 pt-3">
            <div className="mb-2 text-sm text-slate-400">✈️ ផ្ញើដំណឹងទៅអាណាព្យាបាលទាំងថ្នាក់ ({linked}/{studying} បានភ្ជាប់)</div>
            <form action={sendClassMessage.bind(null, id)} className="space-y-2">
              <textarea name="message" rows={3} required placeholder="ឧ. ថ្ងៃស្អែកឈប់សម្រាក..." className={input} />
              <button className={btnPrimary}>✈️ ផ្ញើទៅ Telegram</button>
            </form>
          </div>
          <div className="mt-4 border-t border-white/10 pt-3">
            <div className="mb-2 text-sm text-slate-400">ការប្រឡង</div>
            {exams.map((e) => <Link key={e.id} href={`/exams/${e.id}`} className="block text-sm text-sky-300 hover:underline">• {e.name} ({date(e.exam_date)})</Link>)}
            {!exams.length && <p className="text-sm text-slate-500">មិនទាន់មាន</p>}
          </div>
        </Card>
        <Card title={`សិស្សក្នុងថ្នាក់ (${studying}/${c.capacity ?? "-"})`} className="lg:col-span-2">
          <form action={enrollStudent.bind(null, id)} className="mb-4 flex flex-wrap items-center gap-2">
            <select name="student_id" required className={`${input} max-w-xs`}>
              <option value="">— ជ្រើសសិស្សដើម្បីបញ្ចូល —</option>
              {others.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name_kh}</option>)}
            </select>
            <label className="flex items-center gap-1.5 text-sm text-slate-300"><input type="checkbox" name="invoice" defaultChecked /> ចេញវិក្កយបត្រ {money(c.fee)}</label>
            <button className={btnPrimary}>＋ បញ្ចូល</button>
          </form>
          <div className="overflow-x-auto">
            <table className="w-full"><thead><tr><th className={th}>#</th><th className={th}>កូដ</th><th className={th}>ឈ្មោះ</th><th className={th}>ភេទ</th><th className={th}>ទូរស័ព្ទ</th><th className={th}>វត្តមាន</th><th className={th}>ស្ថានភាព</th><th className={th}>TG</th><th className={th}></th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {students.map((s, i) => (
                  <tr key={s.id}>
                    <td className={`${td} text-slate-500`}>{i + 1}</td><td className={td}>{s.code}</td>
                    <td className={td}><Link className="text-sky-300 hover:underline" href={`/students/${s.id}`}>{s.name_kh}</Link></td>
                    <td className={td}><Badge value={s.gender} options="gender" /></td><td className={td}>{s.phone}</td>
                    <td className={td}>{s.total ? `${Math.round((100 * s.present) / s.total)}%` : "-"}</td>
                    <td className={td}>
                      <form action={setEnrollmentStatus.bind(null, id, s.id, `/classes/${id}`)} className="flex items-center gap-1">
                        <select name="status" defaultValue={s.status} className={`${input} !w-auto py-1 text-xs`}>
                          {optionList("enrollStatus").map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                        </select>
                        <button className="text-xs text-sky-300">✓</button>
                      </form>
                    </td>
                    <td className={td}>{s.telegram_chat_id ? "✈️" : "–"}</td>
                    <td className={`${td} text-right`}>
                      <form action={unenrollStudent.bind(null, id, s.id)}><ConfirmButton message="ដកសិស្សនេះចេញពីថ្នាក់?" className="text-xs text-rose-300">ដកចេញ</ConfirmButton></form>
                    </td>
                  </tr>
                ))}
              </tbody></table>
          </div>
        </Card>
      </div>
    </div>
  );
}
