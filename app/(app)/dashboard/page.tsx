import Link from "next/link";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { MODULES } from "@/lib/modules";
import { money, date, todayISO, monthStartISO } from "@/lib/format";
import { Card, Stat, Flash, Badge } from "@/components/ui";

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const s = await requireSession();
  const today = todayISO();
  const m0 = monthStartISO();

  const st = await one<any>(
    `SELECT
      (SELECT COUNT(*) FROM students WHERE status='ACTIVE') AS students,
      (SELECT COUNT(*) FROM students WHERE registered_at >= $1) AS new_students,
      (SELECT COUNT(*) FROM teachers WHERE status='ACTIVE') AS teachers,
      (SELECT COUNT(*) FROM classes WHERE status='RUNNING') AS classes,
      ((SELECT COALESCE(SUM(amount),0) FROM payments WHERE paid_at >= $1) + (SELECT COALESCE(SUM(amount),0) FROM incomes WHERE income_date >= $1)) AS income,
      (SELECT COALESCE(SUM(amount),0) FROM expenses WHERE expense_date >= $1) AS expense,
      (SELECT COALESCE(SUM(GREATEST(i.amount-i.discount-COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id=i.id),0),0)),0) FROM invoices i WHERE NOT i.cancelled) AS owed,
      (SELECT COUNT(*) FROM leads WHERE status IN ('NEW','CONTACTED','TRIAL')) AS open_leads,
      (SELECT ROUND(100.0*COUNT(*) FILTER (WHERE status IN ('P','L'))/NULLIF(COUNT(*),0)) FROM attendance WHERE att_date >= $2::date - 6) AS att_rate`,
    [m0, today]
  );

  const moduleCounts: Record<string, string> = {
    student: `${st.students} នាក់`,
    teacher: `${st.teachers} នាក់`,
    academic: `${st.classes} ថ្នាក់`,
    finance: money(st.income),
    attendance: st.att_rate != null ? `${st.att_rate}%` : "-",
    exam: "",
    admin: "",
    marketing: `${st.open_leads} leads`,
  };

  const owing = await sql<any>(
    `SELECT i.id, i.number, i.due_date, s.name_kh, (i.amount-i.discount-COALESCE(SUM(p.amount),0)) AS balance
     FROM invoices i JOIN students s ON s.id=i.student_id LEFT JOIN payments p ON p.invoice_id=i.id
     WHERE NOT i.cancelled GROUP BY i.id, s.name_kh HAVING i.amount-i.discount-COALESCE(SUM(p.amount),0) > 0
     ORDER BY i.due_date NULLS LAST LIMIT 6`
  );
  const recent = await sql<any>(
    `SELECT p.amount, p.method, p.paid_at, i.id AS invoice_id, i.number, s.name_kh FROM payments p
     JOIN invoices i ON i.id=p.invoice_id JOIN students s ON s.id=i.student_id ORDER BY p.paid_at DESC, p.id DESC LIMIT 6`
  );
  const exams = await sql<any>(
    `SELECT e.id, e.name, e.exam_date, e.exam_type, c.name AS class_name FROM exams e JOIN classes c ON c.id=e.class_id
     WHERE e.exam_date >= $1 ORDER BY e.exam_date LIMIT 5`, [today]
  );
  const follow = await sql<any>(
    `SELECT id, name, phone, follow_up, status FROM leads WHERE status IN ('NEW','CONTACTED','TRIAL') ORDER BY follow_up NULLS LAST LIMIT 5`
  );
  const notices = await sql<any>(`SELECT title, notice_date FROM notices ORDER BY notice_date DESC LIMIT 3`);

  const profit = st.income - st.expense;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">សួស្តី, {s.name}</h1>
        <p className="text-sm text-slate-400">{date(today)}</p>
      </div>
      <Flash sp={sp} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="សិស្សកំពុងសិក្សា" value={st.students} icon="🎓" tone="blue" href="/students" />
        <Stat label="ថ្នាក់កំពុងដំណើរការ" value={st.classes} icon="🏫" tone="violet" href="/r/classes" />
        <Stat label="គ្រូបង្រៀន" value={st.teachers} icon="👩‍🏫" tone="green" href="/r/teachers" />
        <Stat label="នៅជំពាក់សរុប" value={money(st.owed)} icon="⏳" tone="amber" href="/r/invoices?pay=UNPAID" />
        <Stat label="ចំណូលខែនេះ" value={money(st.income)} icon="📈" tone="green" href="/reports" />
        <Stat label="ចំណាយខែនេះ" value={money(st.expense)} icon="📉" tone="red" href="/r/expenses" />
        <Stat label="ចំណេញ/ខាតខែនេះ" value={money(profit)} icon="💵" tone={profit >= 0 ? "green" : "red"} href="/reports" />
        <Stat label="សិស្សចុះឈ្មោះថ្មីខែនេះ" value={st.new_students} icon="🆕" tone="blue" href="/students" />
      </div>

      {/* Organization flow (from the structure chart) */}
      <Card title="រចនាសម្ព័ន្ធប្រព័ន្ធគ្រប់គ្រងសាលា · School Management Structure">
        <div className="flex flex-col items-center">
          <div className="rounded-xl bg-brand-500 px-10 py-4 text-center shadow-lg shadow-brand-500/20">
            <div className="text-lg font-semibold text-white">គណៈគ្រប់គ្រងសាលា</div>
            <div className="text-sm text-brand-100">School Management</div>
          </div>
          <div className="h-6 w-px bg-slate-600" />
          <div className="hidden h-px w-1/2 bg-slate-600 md:block" />
          <div className="grid w-full gap-3 pt-3 md:grid-cols-2 md:gap-x-6">
            {[0, 1].map((col) => (
              <div key={col} className="relative space-y-3">
                <div className="absolute left-1/2 top-[-12px] hidden h-[calc(100%+12px)] w-px -translate-x-1/2 bg-slate-700 md:block" />
                {MODULES.filter((_, i) => i % 2 === col).map((m) => (
                  <Link key={m.key} href={m.items[0].href}
                    className="relative block rounded-xl border border-sky-400/30 bg-[#11202f] p-3 text-center transition hover:border-sky-300 hover:bg-[#15283b]">
                    <div className="text-base text-white">{m.icon} {m.kh}</div>
                    <div className="text-sm text-sky-300/80">{m.en}</div>
                    {moduleCounts[m.key] && <div className="mt-1 text-xs text-slate-400">{moduleCounts[m.key]}</div>}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`⚠ សិស្សជំពាក់ប្រាក់ (${owing.length})`} right={<Link href="/notifications" className="text-xs text-sky-300">មើលទាំងអស់</Link>}>
          <div className="space-y-2">
            {owing.map((o) => {
              const late = o.due_date && o.due_date < today;
              return (
                <Link key={o.id} href={`/invoices/${o.id}`} className={`flex items-center justify-between rounded-lg px-3 py-2 ${late ? "bg-rose-500/10" : "bg-white/[0.03]"}`}>
                  <div>
                    <div className={late ? "text-rose-300" : "text-slate-200"}>{o.name_kh}</div>
                    <div className="text-xs text-slate-400">{o.number} · កំណត់: {date(o.due_date)} {late && "(លើសកំណត់)"}</div>
                  </div>
                  <div className={late ? "text-rose-300" : "text-amber-300"}>{money(o.balance)}</div>
                </Link>
              );
            })}
            {!owing.length && <p className="text-sm text-slate-500">មិនមានសិស្សជំពាក់</p>}
          </div>
        </Card>

        <Card title="ការទូទាត់ថ្មីៗ" right={<Link href="/payments" className="text-xs text-sky-300">មើលទាំងអស់</Link>}>
          <div className="space-y-2">
            {recent.map((r, i) => (
              <Link key={i} href={`/invoices/${r.invoice_id}`} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                <div>
                  <div className="text-slate-200">{r.name_kh}</div>
                  <div className="text-xs text-slate-400">{r.number} · {date(r.paid_at)}</div>
                </div>
                <div className="flex items-center gap-2"><Badge value={r.method} options="method" /><span className="text-emerald-300">+{money(r.amount)}</span></div>
              </Link>
            ))}
          </div>
        </Card>

        <Card title="📝 ការប្រឡងខាងមុខ">
          <div className="space-y-2">
            {exams.map((e) => (
              <Link key={e.id} href={`/exams/${e.id}`} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                <div>
                  <div className="text-slate-200">{e.name}</div>
                  <div className="text-xs text-slate-400">{e.class_name}</div>
                </div>
                <div className="text-right text-sm"><Badge value={e.exam_type} options="examType" /><div className="mt-1 text-xs text-slate-400">{date(e.exam_date)}</div></div>
              </Link>
            ))}
            {!exams.length && <p className="text-sm text-slate-500">មិនមានការប្រឡងខាងមុខ</p>}
          </div>
        </Card>

        <Card title="📣 Leads ត្រូវតាមដាន" right={<Link href="/r/leads" className="text-xs text-sky-300">មើលទាំងអស់</Link>}>
          <div className="space-y-2">
            {follow.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                <div>
                  <div className="text-slate-200">{l.name}</div>
                  <div className="text-xs text-slate-400">{l.phone} · តាមដាន: {date(l.follow_up)}</div>
                </div>
                <Badge value={l.status} options="leadStatus" />
              </div>
            ))}
          </div>
          {notices.length > 0 && (
            <div className="mt-4 border-t border-white/10 pt-3">
              <div className="mb-2 text-sm text-slate-400">🔔 សេចក្តីជូនដំណឹង</div>
              {notices.map((n, i) => <div key={i} className="text-sm text-slate-300">• {n.title} <span className="text-xs text-slate-500">({date(n.notice_date)})</span></div>)}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
