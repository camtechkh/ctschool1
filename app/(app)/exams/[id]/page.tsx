import Link from "next/link";
import { notFound } from "next/navigation";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { saveScores } from "@/lib/actions";
import { date, grade } from "@/lib/format";
import { Badge, Card, Flash, PageHeader, btnGhost, btnPrimary, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import { sendExamResults } from "@/lib/actions2";

export default async function ExamPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const id = Number((await params).id);
  const sp = await searchParams;
  const ex = await one<any>("SELECT e.*, c.name AS class_name FROM exams e JOIN classes c ON c.id=e.class_id WHERE e.id=$1", [id]);
  if (!ex) notFound();
  const rows = await sql<any>(
    `SELECT s.id, s.code, s.name_kh, r.score, r.remark FROM enrollments en JOIN students s ON s.id=en.student_id
     LEFT JOIN exam_results r ON r.exam_id=$1 AND r.student_id=s.id WHERE en.class_id=$2 ORDER BY s.name_kh`, [id, ex.class_id]
  );
  const scored = rows.filter((r) => r.score != null).map((r) => r.score as number);
  const sorted = [...scored].sort((a, b) => b - a);
  const rank = (sc: number | null) => (sc == null ? "-" : sorted.indexOf(sc) + 1);
  const avg = scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : 0;
  const pass = scored.filter((x) => (100 * x) / ex.max_score >= 50).length;
  return (
    <div>
      <PageHeader title={ex.name} sub={`📝 ${ex.class_name} · ${date(ex.exam_date)} · ពិន្ទុពេញ ${ex.max_score}`}>
        <Badge value={ex.exam_type} options="examType" />
        <ExportBar target="exam-area" filename={`Exam_${id}`} title={`${ex.name} — ${ex.class_name}`} />
        <form action={sendExamResults.bind(null, id)}><button className={btnGhost}>✈️ ផ្ញើលទ្ធផលទៅ Telegram</button></form>
        <Link href={`/r/exams?edit=${id}`} className={btnGhost}>✏️ កែប្រែ</Link>
      </PageHeader>
      <Flash sp={sp} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 print:hidden">
        {[["បានដាក់ពិន្ទុ", `${scored.length}/${rows.length}`], ["មធ្យមភាគ", avg.toFixed(1)], ["ខ្ពស់បំផុត", sorted[0] ?? "-"], ["ជាប់ (≥50%)", `${pass}/${scored.length}`]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-white/10 bg-[#161b22] p-3"><div className="text-xs text-slate-400">{k}</div><div className="text-xl font-semibold text-white">{v}</div></div>
        ))}
      </div>
      <Card>
        <form action={saveScores.bind(null, id)}>
          <div className="overflow-x-auto" id="exam-area">
            <div className="export-only mb-3 text-center"><div className="text-lg font-bold">{ex.name}</div><div className="text-sm">{ex.class_name} · {date(ex.exam_date)} · ពិន្ទុពេញ {ex.max_score}</div></div>
            <table className="w-full"><thead className="border-b border-white/10"><tr>
              <th className={th}>#</th><th className={th}>កូដ</th><th className={th}>ឈ្មោះ</th><th className={th}>ពិន្ទុ</th><th className={th}>និទ្ទេស</th><th className={th}>ចំណាត់ថ្នាក់</th><th className={th}>មតិ</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {rows.map((r, i) => (
                  <tr key={r.id}>
                    <td className={`${td} text-slate-500`}>{i + 1}</td><td className={td}>{r.code}</td>
                    <td className={td}><Link href={`/students/${r.id}`} className="hover:underline">{r.name_kh}</Link></td>
                    <td className={td}><input name={`score_${r.id}`} type="number" step="any" min={0} max={ex.max_score} defaultValue={r.score ?? ""} className={`${input} !w-24`} /></td>
                    <td className={td}>{r.score != null ? grade((100 * r.score) / ex.max_score) : "-"}</td>
                    <td className={td}>{rank(r.score)}</td>
                    <td className={td}><input name={`remark_${r.id}`} defaultValue={r.remark ?? ""} className={`${input} min-w-32`} /></td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={7} className="py-8 text-center text-sm text-slate-500">ថ្នាក់នេះមិនទាន់មានសិស្ស</td></tr>}
              </tbody></table>
          </div>
          {rows.length > 0 && <button className={`${btnPrimary} mt-4 print:hidden`}>💾 រក្សាទុកពិន្ទុ</button>}
        </form>
        <p className="mt-3 text-xs text-slate-500">និទ្ទេស: A ≥90 · B ≥80 · C ≥70 · D ≥60 · E ≥50 · F &lt;50 (%)</p>
      </Card>
    </div>
  );
}
