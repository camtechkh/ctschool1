import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { money, date, grade, todayISO } from "@/lib/format";
import { OPTIONS, optionList } from "@/lib/options";
import { saveStudentPhoto, sendStudentMessage, setEnrollmentStatus, moveStudent, addMonthlyInvoice } from "@/lib/actions2";
import { Badge, Card, Flash, PageHeader, btnGhost, btnPrimary, input, th, td } from "@/components/ui";
import PhotoInput from "@/components/PhotoInput";

export default async function StudentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const session = await requireSession();
  const id = Number((await params).id);
  const sp = await searchParams;
  const s = await one<any>("SELECT * FROM students WHERE id=$1", [id]);
  if (!s) notFound();
  const set = await one<any>("SELECT telegram_bot_username, telegram_bot_token FROM settings WHERE id=1");
  const classes = await sql<any>(
    `SELECT c.id, c.name, c.status AS class_status, co.name AS course, co.hours, t.name AS teacher, e.enrolled_at, e.status, e.plan, c.end_date,
      (SELECT COUNT(*) FILTER (WHERE a.status IN ('P','L')) FROM attendance a WHERE a.class_id=c.id AND a.student_id=$1)::int AS present,
      (SELECT COUNT(*) FROM attendance a WHERE a.class_id=c.id AND a.student_id=$1)::int AS total
     FROM enrollments e JOIN classes c ON c.id=e.class_id JOIN courses co ON co.id=c.course_id LEFT JOIN teachers t ON t.id=c.teacher_id
     WHERE e.student_id=$1 ORDER BY e.enrolled_at DESC`, [id]
  );
  const otherClasses = await sql<any>("SELECT id, name FROM classes WHERE status<>'DONE' ORDER BY name");
  const results = await sql<any>(
    `SELECT e.id, e.name, e.exam_type, e.exam_date, e.max_score, c.name AS class_name, r.score
     FROM exam_results r JOIN exams e ON e.id=r.exam_id JOIN classes c ON c.id=e.class_id WHERE r.student_id=$1 ORDER BY e.exam_date DESC`, [id]
  );
  const invoices = await sql<any>(
    `SELECT i.*, COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id=i.id),0) AS paid FROM invoices i WHERE i.student_id=$1 ORDER BY i.due_date NULLS LAST, i.id`, [id]
  );
  const logs = await sql<any>("SELECT sent_at, kind, message, ok, error FROM telegram_logs WHERE student_id=$1 ORDER BY id DESC LIMIT 5", [id]);
  const open = invoices.filter((i) => !i.cancelled && i.amount - i.discount - i.paid > 0.001);
  const owed = open.reduce((a, i) => a + (i.amount - i.discount - i.paid), 0);
  const nextDue = open[0];
  const tgLink = set?.telegram_bot_username ? `https://t.me/${set.telegram_bot_username}?start=${s.code}` : "";
  const qr = tgLink ? await QRCode.toDataURL(tgLink, { margin: 1, width: 220 }) : "";
  const today = todayISO();
  const ret = `/students/${id}`;
  const info: [string, React.ReactNode][] = [
    ["ឈ្មោះឡាតាំង", s.name_en || "-"], ["ភេទ", OPTIONS.gender[s.gender]?.[0] ?? "-"], ["ថ្ងៃកំណើត", date(s.dob)],
    ["📞 ទូរស័ព្ទ", s.phone || "-"], ["✉️ អ៊ីមែល", s.email || "-"], ["📍 អាសយដ្ឋាន", s.address || "-"],
    ["👪 អាណាព្យាបាល", `${s.parent_name || "-"}${s.parent_phone ? " · " + s.parent_phone : ""}`], ["ថ្ងៃចុះឈ្មោះ", date(s.registered_at)],
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="ព័ត៌មានលម្អិតសិស្ស" sub={`🎓 ${s.name_kh} · ${s.code}`}>
        {nextDue && <Link href={`/invoices/${nextDue.id}`} className={btnPrimary}>💵 បង់ប្រាក់</Link>}
        <Link href={`/cards?student=${id}`} className={btnGhost}>🪪 កាត / បណ្ណសរសើរ</Link>
        <Link href={`/r/students?edit=${id}`} className={btnGhost}>✏️ កែសម្រួល</Link>
      </PageHeader>
      <Flash sp={sp} />

      {nextDue && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#161b22] p-4">
          <div>
            <div className="text-sm text-slate-200">ការបង់ប្រាក់បន្ទាប់ ({OPTIONS.incomeCategory[nextDue.kind]?.[0] ?? "ថ្លៃសិក្សា"})</div>
            <div className={`text-xs ${nextDue.due_date && nextDue.due_date < today ? "text-rose-300" : "text-slate-400"}`}>ថ្ងៃកំណត់: {date(nextDue.due_date)} {nextDue.due_date && nextDue.due_date < today && "(លើសកំណត់)"}</div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-lg font-semibold text-white">{money(nextDue.amount - nextDue.discount - nextDue.paid)}</span>
            <Link href={`/invoices/${nextDue.id}`} className={btnPrimary}>✓ បង់ប្រាក់ / បង់ផ្តាច់</Link>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-col items-center text-center">
              {s.photo ? <img src={s.photo} alt="" className="h-24 w-24 rounded-full object-cover ring-2 ring-white/10" /> :
                <div className="grid h-24 w-24 place-items-center rounded-full bg-white/10 text-xl text-slate-300">{(s.name_en || s.name_kh).slice(0, 2)}</div>}
              <div className="mt-2 text-lg font-semibold text-white">{s.name_kh}</div>
              <div className="text-xs text-slate-400">{s.code}</div>
              <div className="mt-1"><Badge value={s.status} options="studentStatus" /></div>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              {info.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-slate-400">{k}</dt><dd className="text-right text-slate-200">{v}</dd></div>)}
            </dl>
            {s.note && <p className="mt-3 rounded bg-white/5 p-2 text-sm text-slate-300">{s.note}</p>}
            <div className={`mt-4 rounded-lg p-3 text-center text-sm ${owed > 0 ? "bg-rose-500/10 text-rose-300" : "bg-emerald-500/10 text-emerald-300"}`}>
              {owed > 0 ? `នៅជំពាក់: ${money(owed)}` : "បង់គ្រប់ ✓"}
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-xs text-slate-400">📷 ប្តូររូបថត</summary>
              <form action={saveStudentPhoto.bind(null, id)} className="mt-2 space-y-2">
                <PhotoInput initial={s.photo || ""} label="ជ្រើសរូប" />
                <button className={btnGhost}>💾 រក្សាទុករូប</button>
              </form>
            </details>
          </Card>

          <Card title="✈️ Telegram អាណាព្យាបាល">
            {s.telegram_chat_id ? (
              <div className="mb-3 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">✓ បានភ្ជាប់ {s.telegram_name && `(${s.telegram_name})`}</div>
            ) : (
              <div className="mb-3 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-300">មិនទាន់ភ្ជាប់</div>
            )}
            {!set?.telegram_bot_token ? (
              <p className="text-sm text-slate-400">សូមដាក់ Telegram Bot Token ក្នុង <Link href="/settings" className="text-sky-300">ការកំណត់</Link> ជាមុនសិន។</p>
            ) : (
              <>
                {!s.telegram_chat_id && tgLink && (
                  <div className="mb-3 text-center">
                    <img src={qr} alt="QR" className="mx-auto h-36 w-36 rounded bg-white p-1" />
                    <p className="mt-2 text-xs text-slate-400">ឱ្យអាណាព្យាបាលស្កេន QR ឬចុចតំណ រួចចុច Start</p>
                    <a href={tgLink} target="_blank" className="break-all text-xs text-sky-300">{tgLink}</a>
                  </div>
                )}
                <form action={sendStudentMessage.bind(null, id)} className="space-y-2">
                  <textarea name="message" rows={3} placeholder="សរសេរសារទៅអាណាព្យាបាល..." className={input} disabled={!s.telegram_chat_id} />
                  <button disabled={!s.telegram_chat_id} className={`${btnPrimary} disabled:opacity-50`}>✈️ ផ្ញើ</button>
                </form>
              </>
            )}
            {logs.length > 0 && (
              <div className="mt-3 space-y-1 border-t border-white/10 pt-2">
                {logs.map((l, i) => (
                  <div key={i} className="text-xs text-slate-400">{l.ok ? "✓" : "✗"} {new Date(l.sent_at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" })} · {l.kind}{!l.ok && <span className="text-rose-300"> — {l.error}</span>}</div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Card title="📚 ថ្នាក់រៀនដែលបានចុះឈ្មោះ">
            <div className="overflow-x-auto">
              <table className="w-full"><thead><tr><th className={th}>ថ្នាក់ / វគ្គសិក្សា</th><th className={th}>ថ្ងៃចុះឈ្មោះ</th><th className={th}>វត្តមាន</th><th className={th}>ស្ថានភាព</th><th className={th}></th></tr></thead>
                <tbody className="divide-y divide-white/5">
                  {classes.map((c) => (
                    <tr key={c.id}>
                      <td className={td}>
                        <Link className="text-sky-300 hover:underline" href={`/classes/${c.id}`}>{c.name}</Link>
                        <div className="text-xs text-slate-400">{c.course} · {c.teacher || "-"} · <Badge value={c.plan} options="plan" /></div>
                      </td>
                      <td className={td}>{date(c.enrolled_at)}</td>
                      <td className={td}>{c.total ? `${Math.round((100 * c.present) / c.total)}% (${c.present}/${c.total})` : "-"}</td>
                      <td className={td}>
                        <form action={setEnrollmentStatus.bind(null, c.id, id, ret)} className="flex items-center gap-1">
                          <select name="status" defaultValue={c.status} className={`${input} !w-auto py-1 text-xs`}>
                            {optionList("enrollStatus").map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                          </select>
                          <button className="text-xs text-sky-300">✓</button>
                        </form>
                      </td>
                      <td className={td}>
                        <details>
                          <summary className="cursor-pointer text-xs text-amber-300">⇄ ប្តូរថ្នាក់</summary>
                          <form action={moveStudent.bind(null, c.id, id)} className="mt-1 flex gap-1">
                            <select name="class_id" className={`${input} !w-auto py-1 text-xs`}>
                              {otherClasses.filter((o) => o.id !== c.id).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                            </select>
                            <button className="text-xs text-sky-300">✓</button>
                          </form>
                        </details>
                      </td>
                    </tr>
                  ))}
                  {!classes.length && <tr><td colSpan={5} className="py-6 text-center text-sm text-slate-500">មិនទាន់ចុះឈ្មោះថ្នាក់</td></tr>}
                </tbody></table>
            </div>
          </Card>

          <Card title="🧾 វិក្កយបត្រថ្មីៗ" right={session.role !== "TEACHER" && (
            <details className="relative">
              <summary className="cursor-pointer text-xs text-sky-300">＋ បន្ថែមវិក្កយបត្រ / រំលស់ខែ</summary>
              <form action={addMonthlyInvoice.bind(null, id)} className="absolute right-0 z-10 mt-2 w-72 space-y-2 rounded-lg border border-white/10 bg-[#0d1117] p-3">
                <input name="description" defaultValue="ការបង់រំលស់ខែ" className={input} />
                <select name="kind" className={input}>{optionList("incomeCategory").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                <select name="class_id" className={input}><option value="">— ថ្នាក់ —</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <input name="amount" type="number" step="any" placeholder="ទឹកប្រាក់ $" required className={input} />
                <input name="due_date" type="date" defaultValue={today} className={input} />
                <button className={btnPrimary}>បង្កើត</button>
              </form>
            </details>
          )}>
            <div className="overflow-x-auto">
              <table className="w-full"><thead><tr><th className={th}>លេខវិក្កយបត្រ</th><th className={th}>បរិយាយ</th><th className={th}>ចំនួនទឹកប្រាក់</th><th className={th}>នៅជំពាក់</th><th className={th}>ថ្ងៃកំណត់</th><th className={th}>ស្ថានភាព</th><th className={th}></th></tr></thead>
                <tbody className="divide-y divide-white/5">
                  {invoices.map((i) => {
                    const bal = Math.max(0, i.amount - i.discount - i.paid);
                    const st = i.cancelled ? "CANCELLED" : bal <= 0.001 ? "PAID" : i.paid > 0 ? "PARTIAL" : "UNPAID";
                    return (
                      <tr key={i.id}>
                        <td className={td}><Link href={`/invoices/${i.id}`} className="text-sky-300 hover:underline">{i.number}</Link></td>
                        <td className={`${td} text-xs`}>{i.description}</td>
                        <td className={td}>{money(i.amount - i.discount)}</td>
                        <td className={td}>{money(bal)}</td>
                        <td className={td}>{date(i.due_date)}</td>
                        <td className={td}><Badge value={st} options="invoiceStatus" /></td>
                        <td className={td}>{(st === "UNPAID" || st === "PARTIAL") && <Link href={`/invoices/${i.id}`} className="rounded border border-white/10 px-2 py-1 text-xs text-emerald-300">💵 បង់ប្រាក់</Link>}</td>
                      </tr>
                    );
                  })}
                  {!invoices.length && <tr><td colSpan={7} className="py-6 text-center text-sm text-slate-500">មិនមានវិក្កយបត្រ</td></tr>}
                </tbody></table>
            </div>
          </Card>

          <Card title="📝 លទ្ធផលប្រឡង">
            <table className="w-full"><thead><tr><th className={th}>ការប្រឡង</th><th className={th}>ថ្នាក់</th><th className={th}>កាលបរិច្ឆេទ</th><th className={th}>ពិន្ទុ</th><th className={th}>និទ្ទេស</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {results.map((r) => (
                  <tr key={r.id}><td className={td}><Link className="text-sky-300 hover:underline" href={`/exams/${r.id}`}>{r.name}</Link></td><td className={td}>{r.class_name}</td><td className={td}>{date(r.exam_date)}</td>
                    <td className={td}>{r.score ?? "-"} / {r.max_score}</td><td className={td}>{r.score != null ? grade((100 * r.score) / r.max_score) : "-"}</td></tr>
                ))}
                {!results.length && <tr><td colSpan={5} className="py-6 text-center text-sm text-slate-500">មិនទាន់មានលទ្ធផល</td></tr>}
              </tbody></table>
          </Card>
        </div>
      </div>
    </div>
  );
}
