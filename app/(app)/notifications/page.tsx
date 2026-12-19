import Link from "next/link";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { money, date, todayISO } from "@/lib/format";
import { sendPaymentReminders, broadcastMessage } from "@/lib/actions2";
import { Card, Flash, PageHeader, btnPrimary, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";

export default async function Notifications({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const sp = await searchParams;
  const today = todayISO();
  const days = Number(sp.days || 7);
  const set = await one<any>("SELECT telegram_bot_token, telegram_bot_username FROM settings WHERE id=1");
  const due = await sql<any>(
    `SELECT i.id, i.number, i.description, i.due_date, i.kind, s.id AS sid, s.name_kh, s.code, s.phone, s.parent_phone, s.telegram_chat_id,
       i.amount - i.discount - COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id=i.id),0) AS balance
     FROM invoices i JOIN students s ON s.id=i.student_id
     WHERE NOT i.cancelled AND i.due_date <= $1::date + $2::int
       AND i.amount - i.discount > COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id=i.id),0)
     ORDER BY i.due_date`, [today, days]
  );
  const logs = await sql<any>(
    "SELECT l.*, s.name_kh FROM telegram_logs l LEFT JOIN students s ON s.id=l.student_id ORDER BY l.id DESC LIMIT 30"
  );
  const tg = await one<any>("SELECT COUNT(*) FILTER (WHERE telegram_chat_id<>'')::int AS linked, COUNT(*)::int AS total FROM students WHERE status='ACTIVE'");
  const total = due.reduce((a, r) => a + r.balance, 0);
  return (
    <div className="space-y-4">
      <PageHeader title="ការជូនដំណឹង" sub="🏛️ សិស្សជិត/លើសកំណត់បង់ប្រាក់ · ផ្ញើដំណឹងទៅ Telegram អាណាព្យាបាល" />
      <Flash sp={sp} />
      {!set?.telegram_bot_token && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          ✈️ មិនទាន់ភ្ជាប់ Telegram Bot ។ ចូល <Link href="/settings" className="underline">ការកំណត់</Link> ដើម្បីដាក់ Bot Token (បង្កើតពី @BotFather)។
        </div>
      )}
      <Card title={`⏰ សិស្សជិត/លើសកំណត់បង់ប្រាក់ (${due.length}) · ${money(total)}`} right={<ExportBar target="due-table" filename="Payment_Due" title="សិស្សជិត/លើសកំណត់បង់ប្រាក់" landscape />}>
        <form className="mb-3 flex items-center gap-2 print:hidden">
          <span className="text-sm text-slate-400">បង្ហាញកំណត់ក្នុងរយៈ</span>
          <select name="days" defaultValue={days} className={`${input} !w-auto`}>
            {[0, 3, 7, 14, 30].map((d) => <option key={d} value={d}>{d === 0 ? "លើសកំណត់ / ថ្ងៃនេះ" : `${d} ថ្ងៃខាងមុខ`}</option>)}
          </select>
          <button className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-200">បង្ហាញ</button>
        </form>
        <form action={sendPaymentReminders}>
          <div className="overflow-x-auto" id="due-table">
            <ReportHeader title="សិស្សជិត/លើសកំណត់បង់ប្រាក់" sub={date(today)} />
            <table className="w-full"><thead className="border-b border-white/10"><tr>
              <th className={`${th} no-export`}><span title="ជ្រើសទាំងអស់">✓</span></th><th className={th}>សិស្ស</th><th className={th}>ទូរស័ព្ទ</th><th className={th}>វិក្កយបត្រ</th><th className={th}>បរិយាយ</th><th className={th}>ថ្ងៃកំណត់</th><th className={`${th} text-right`}>ទឹកប្រាក់</th><th className={`${th} no-export`}>TG</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {due.map((r) => {
                  const late = r.due_date && r.due_date < today;
                  return (
                    <tr key={r.id} className={late ? "bg-rose-500/5" : ""}>
                      <td className={`${td} no-export`}><input type="checkbox" name="invoice" value={r.id} defaultChecked={!!r.telegram_chat_id} disabled={!r.telegram_chat_id} /></td>
                      <td className={td}><Link href={`/students/${r.sid}`} className="hover:underline">{r.name_kh}</Link><div className="text-xs text-slate-500">{r.code}</div></td>
                      <td className={`${td} text-xs`}>{r.phone}{r.parent_phone && <div>{r.parent_phone}</div>}</td>
                      <td className={td}><Link href={`/invoices/${r.id}`} className="text-sky-300 hover:underline">{r.number}</Link></td>
                      <td className={`${td} text-xs`}>{r.description}</td>
                      <td className={td}><span className={late ? "text-rose-300" : "text-amber-300"}>{date(r.due_date)}{late && " (លើសកំណត់)"}</span></td>
                      <td className={`${td} text-right`}>{money(r.balance)}</td>
                      <td className={`${td} no-export`}>{r.telegram_chat_id ? "✈️" : "–"}</td>
                    </tr>
                  );
                })}
                {!due.length && <tr><td colSpan={8} className="py-8 text-center text-sm text-slate-500">មិនមានសិស្សជិតកំណត់បង់ប្រាក់ 🎉</td></tr>}
              </tbody></table>
          </div>
          {due.length > 0 && <button className={`${btnPrimary} mt-3`} disabled={!set?.telegram_bot_token}>✈️ ផ្ញើរំលឹកបង់ប្រាក់ទៅអាណាព្យាបាលដែលបានជ្រើស</button>}
        </form>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`📣 ផ្ញើដំណឹងទៅអាណាព្យាបាលទាំងអស់ (${tg?.linked}/${tg?.total} បានភ្ជាប់ Telegram)`}>
          <form action={broadcastMessage} className="space-y-2">
            <textarea name="message" rows={4} required placeholder="ឧ. សាលាឈប់សម្រាកបុណ្យចូលឆ្នាំ ពីថ្ងៃ... ដល់ថ្ងៃ..." className={input} />
            <button className={btnPrimary} disabled={!set?.telegram_bot_token}>✈️ ផ្ញើទៅទាំងអស់</button>
          </form>
          <p className="mt-3 text-xs text-slate-500">ផ្ញើតាមថ្នាក់: ចូលទំព័រថ្នាក់។ ផ្ញើម្នាក់ៗ: ចូលទំព័រសិស្ស។ ដំណឹងអវត្តមាន: ធីកនៅពេលរក្សាទុកវត្តមាន។</p>
        </Card>
        <Card title="🧾 ប្រវត្តិការផ្ញើ Telegram (៣០ ចុងក្រោយ)">
          <div className="max-h-80 space-y-1 overflow-y-auto text-xs">
            {logs.map((l) => (
              <div key={l.id} className="flex justify-between gap-2 border-b border-white/5 py-1">
                <span className={l.ok ? "text-slate-300" : "text-rose-300"}>{l.ok ? "✓" : "✗"} {l.kind} · {l.name_kh || "-"} {!l.ok && `— ${l.error}`}</span>
                <span className="shrink-0 text-slate-500">{new Date(l.sent_at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" })}</span>
              </div>
            ))}
            {!logs.length && <p className="text-slate-500">មិនទាន់មានការផ្ញើ</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
