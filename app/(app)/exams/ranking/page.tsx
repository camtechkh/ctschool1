import Link from "next/link";
import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { grade } from "@/lib/format";
import { Card, PageHeader, btnGhost, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";

export default async function Ranking({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const sp = await searchParams;
  const classes = await sql<any>("SELECT id, name FROM classes WHERE id IN (SELECT class_id FROM exams) ORDER BY name");
  const classId = Number(sp.class || classes[0]?.id || 0);
  const exams = await sql<any>("SELECT id, name, max_score FROM exams WHERE class_id=$1 ORDER BY exam_date, id", [classId]);
  const students = await sql<any>(
    `SELECT s.id, s.code, s.name_kh FROM enrollments e JOIN students s ON s.id=e.student_id WHERE e.class_id=$1`, [classId]
  );
  const results = await sql<any>(
    `SELECT r.exam_id, r.student_id, r.score FROM exam_results r JOIN exams e ON e.id=r.exam_id WHERE e.class_id=$1 AND r.score IS NOT NULL`, [classId]
  );
  const map = new Map(results.map((r) => [`${r.exam_id}-${r.student_id}`, r.score as number]));
  const table = students.map((s) => {
    let sum = 0, max = 0;
    const scores = exams.map((e) => {
      const v = map.get(`${e.id}-${s.id}`);
      if (v != null) { sum += v; max += e.max_score; }
      return v;
    });
    return { ...s, scores, pct: max ? (100 * sum) / max : null };
  }).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));
  return (
    <div>
      <PageHeader title="លទ្ធផល និងចំណាត់ថ្នាក់" sub="📝 គ្រប់គ្រងការប្រឡង · Examination">
        <ExportBar target="rank-area" filename="Ranking" title="លទ្ធផល និងចំណាត់ថ្នាក់" landscape />
        <Link href="/r/exams" className={btnGhost}>បញ្ជីការប្រឡង</Link>
      </PageHeader>
      <Card>
        <form className="mb-4 flex gap-2 print:hidden">
          <select name="class" defaultValue={classId} className={`${input} max-w-md`}>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button className={btnGhost}>បង្ហាញ</button>
        </form>
        <div className="overflow-x-auto" id="rank-area">
          <div className="export-only mb-3 text-center text-lg font-bold">លទ្ធផល និងចំណាត់ថ្នាក់ · {classes.find((c) => c.id === classId)?.name}</div>
          <table className="w-full"><thead className="border-b border-white/10"><tr>
            <th className={th}>ចំណាត់ថ្នាក់</th><th className={th}>កូដ</th><th className={th}>ឈ្មោះ</th>
            {exams.map((e) => <th key={e.id} className={th}>{e.name} (/{e.max_score})</th>)}
            <th className={th}>មធ្យម %</th><th className={th}>និទ្ទេស</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {table.map((r, i) => (
                <tr key={r.id}>
                  <td className={td}>{r.pct != null ? (i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1) : "-"}</td>
                  <td className={td}>{r.code}</td><td className={td}>{r.name_kh}</td>
                  {r.scores.map((v: number | undefined, j: number) => <td key={j} className={td}>{v ?? "-"}</td>)}
                  <td className={td}>{r.pct != null ? r.pct.toFixed(1) : "-"}</td>
                  <td className={td}>{r.pct != null ? grade(r.pct) : "-"}</td>
                </tr>
              ))}
              {!table.length && <tr><td colSpan={exams.length + 5} className="py-8 text-center text-sm text-slate-500">មិនមានទិន្នន័យ</td></tr>}
            </tbody></table>
        </div>
      </Card>
    </div>
  );
}
