import Link from "next/link";
import { notFound } from "next/navigation";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { money, date, grade } from "@/lib/format";
import { Badge, Card, Flash, PageHeader, btnGhost, btnPrimary, th, td } from "@/components/ui";

export default async function StudentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const id = Number((await params).id);
  const sp = await searchParams;
  const s = await one<any>("SELECT * FROM students WHERE id=$1", [id]);
  if (!s) notFound();
  const classes = await sql<any>(
    `SELECT c.id, c.name, c.schedule, c.status, co.name AS course, t.name AS teacher, e.enrolled_at,
      (SELECT COUNT(*) FILTER (WHERE a.status IN ('P','L')) FROM attendance a WHERE a.class_id=c.id AND a.student_id=$1) AS present,
      (SELECT COUNT(*) FROM attendance a WHERE a.class_id=c.id AND a.student_id=$1) AS total
     FROM enrollments e JOIN classes c ON c.id=e.class_id JOIN courses co ON co.id=c.course_id LEFT JOIN teachers t ON t.id=c.teacher_id
     WHERE e.student_id=$1 ORDER BY e.enrolled_at DESC`, [id]
  );
  const results = await sql<any>(
    `SELECT e.id, e.name, e.exam_type, e.exam_date, e.max_score, c.name AS class_name, r.score
     FROM exam_results r JOIN exams e ON e.id=r.exam_id JOIN classes c ON c.id=e.class_id WHERE r.student_id=$1 ORDER BY e.exam_date DESC`, [id]
  );
  const invoices = await sql<any>(
    `SELECT i.*, COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id=i.id),0) AS paid FROM invoices i WHERE i.student_id=$1 ORDER BY i.id DESC`, [id]
  );
  const owed = invoices.reduce((a, i) => a + Math.max(0, i.amount - i.discount - i.paid), 0);
  const info: [string, React.ReactNode][] = [
    ["កូដសិស្ស", s.code], ["ឈ្មោះឡាតាំង", s.name_en || "-"], ["ភេទ", <Badge key="g" value={s.gender} options="gender" />],
    ["ថ្ងៃកំណើត", date(s.dob)], ["ទូរស័ព្ទ", s.phone || "-"], ["អាសយដ្ឋាន", s.address || "-"],
    ["អាណាព្យាបាល", `${s.parent_name || "-"} ${s.parent_phone ? "· " + s.parent_phone : ""}`], ["ថ្ងៃចុះឈ្មោះ", date(s.registered_at)],
  ];
  return (
    <div className="space-y-4">
      <PageHeader title={s.name_kh} sub={`🎓 គ្រប់គ្រងសិស្ស · ${s.code}`}>
        <Badge value={s.status} options="studentStatus" />
        <Link href={`/r/students?edit=${id}`} className={btnGhost}>✏️ កែប្រែ</Link>
        <Link href={`/r/invoices?new=1`} className={btnPrimary}>＋ វិក្កយបត្រ</Link>
      </PageHeader>
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="ព័ត៌មានផ្ទាល់ខ្លួន">
          <dl className="space-y-2 text-sm">
            {info.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-slate-400">{k}</dt><dd className="text-right text-slate-200">{v}</dd></div>)}
          </dl>
          {s.note && <p className="mt-3 rounded bg-white/5 p-2 text-sm text-slate-300">{s.note}</p>}
          <div className="mt-4 rounded-lg bg-amber-500/10 p-3 text-sm"><span className="text-slate-400">នៅជំពាក់៖ </span><span className="font-semibold text-amber-300">{money(owed)}</span></div>
        </Card>
        <Card title="ថ្នាក់ដែលបានចុះឈ្មោះ" className="lg:col-span-2">
          <table className="w-full"><thead><tr><th className={th}>ថ្នាក់</th><th className={th}>វគ្គ</th><th className={th}>គ្រូ</th><th className={th}>វត្តមាន</th><th className={th}>ស្ថានភាព</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {classes.map((c) => (
                <tr key={c.id}><td className={td}><Link className="text-sky-300 hover:underline" href={`/classes/${c.id}`}>{c.name}</Link></td><td className={td}>{c.course}</td><td className={td}>{c.teacher || "-"}</td>
                  <td className={td}>{c.total ? `${Math.round((100 * c.present) / c.total)}% (${c.present}/${c.total})` : "-"}</td><td className={td}><Badge value={c.status} options="classStatus" /></td></tr>
              ))}
              {!classes.length && <tr><td colSpan={5} className="py-6 text-center text-sm text-slate-500">មិនទាន់ចុះឈ្មោះថ្នាក់</td></tr>}
            </tbody></table>
        </Card>
        <Card title="លទ្ធផលប្រឡង" className="lg:col-span-2">
          <table className="w-full"><thead><tr><th className={th}>ការប្រឡង</th><th className={th}>ថ្នាក់</th><th className={th}>កាលបរិច្ឆេទ</th><th className={th}>ពិន្ទុ</th><th className={th}>និទ្ទេស</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {results.map((r) => (
                <tr key={r.id}><td className={td}><Link className="text-sky-300 hover:underline" href={`/exams/${r.id}`}>{r.name}</Link></td><td className={td}>{r.class_name}</td><td className={td}>{date(r.exam_date)}</td>
                  <td className={td}>{r.score ?? "-"} / {r.max_score}</td><td className={td}>{r.score != null ? grade((100 * r.score) / r.max_score) : "-"}</td></tr>
              ))}
              {!results.length && <tr><td colSpan={5} className="py-6 text-center text-sm text-slate-500">មិនទាន់មានលទ្ធផល</td></tr>}
            </tbody></table>
        </Card>
        <Card title="វិក្កយបត្រ">
          <div className="space-y-2">
            {invoices.map((i) => {
              const bal = i.amount - i.discount - i.paid;
              return (
                <Link key={i.id} href={`/invoices/${i.id}`} className="flex justify-between rounded-lg bg-white/[0.03] px-3 py-2 text-sm">
                  <div><div className="text-slate-200">{i.number}</div><div className="text-xs text-slate-400">{date(i.created_at)}</div></div>
                  <div className="text-right"><div>{money(i.amount - i.discount)}</div>
                    <Badge value={bal <= 0 ? "PAID" : i.paid > 0 ? "PARTIAL" : "UNPAID"} options="invoiceStatus" /></div>
                </Link>
              );
            })}
            {!invoices.length && <p className="text-sm text-slate-500">មិនមានវិក្កយបត្រ</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
