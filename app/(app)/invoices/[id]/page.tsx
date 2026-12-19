import Link from "next/link";
import { notFound } from "next/navigation";
import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { addPayment, deletePayment } from "@/lib/actions";
import { cancelInvoice, sendInvoiceTelegram } from "@/lib/actions2";
import { money, date, todayISO } from "@/lib/format";
import { optionList } from "@/lib/options";
import { Badge, Card, Flash, PageHeader, btnGhost, btnPrimary, input } from "@/components/ui";
import ConfirmButton from "@/components/ConfirmButton";
import PrintButton from "@/components/PrintButton";

export default async function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const session = await requireSession();
  const id = Number((await params).id);
  const sp = await searchParams;
  const inv = await one<any>(
    `SELECT i.*, s.code, s.name_kh, s.name_en, s.phone, s.address, s.telegram_chat_id FROM invoices i JOIN students s ON s.id=i.student_id WHERE i.id=$1`, [id]
  );
  if (!inv) notFound();
  const pays = await sql<any>("SELECT * FROM payments WHERE invoice_id=$1 ORDER BY paid_at, id", [id]);
  const school = await one<any>("SELECT * FROM settings WHERE id=1");
  const total = inv.amount - inv.discount;
  const paid = pays.reduce((a, p) => a + p.amount, 0);
  const bal = total - paid;
  const status = inv.cancelled ? "CANCELLED" : bal <= 0 ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID";
  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <PageHeader title={`វិក្កយបត្រ ${inv.number}`} sub="💰 គ្រប់គ្រងហិរញ្ញវត្ថុ">
          <PrintButton className={btnGhost} />
          <Link href={`/students/${inv.student_id}`} className={btnGhost}>👤 សិស្ស</Link>
          <Link href={`/r/invoices?edit=${id}`} className={btnGhost}>✏️ កែប្រែ</Link>
          {inv.telegram_chat_id && <form action={sendInvoiceTelegram.bind(null, id)}><button className={btnGhost}>✈️ ផ្ញើ Telegram</button></form>}
          {(session.role === "ADMIN" || session.role === "ACCOUNTANT") && (
            <form action={cancelInvoice.bind(null, id, !!inv.cancelled)}><ConfirmButton message={inv.cancelled ? "ស្តារវិក្កយបត្រនេះ?" : "លុបចោលវិក្កយបត្រនេះ?"} className={btnGhost}>{inv.cancelled ? "↩ ស្តារ" : "🚫 លុបចោល"}</ConfirmButton></form>
          )}
        </PageHeader>
        <Flash sp={sp} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="print-area rounded-xl border border-white/10 bg-[#161b22] p-6 lg:col-span-2 print:border-0">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <div className="text-xl font-semibold text-white">{school?.school_name}</div>
              <div className="text-sm text-slate-400">{school?.school_name_en}</div>
              <div className="mt-1 text-xs text-slate-400">{school?.address} · {school?.phone}</div>
            </div>
            <div className="text-right">
              <div className="text-lg font-semibold text-white">វិក្កយបត្រ / INVOICE</div>
              <div className="text-sm text-slate-300">{inv.number}</div>
              <div className="text-xs text-slate-400">ថ្ងៃចេញ: {date(inv.created_at)} · កំណត់: {date(inv.due_date)}</div>
            </div>
          </div>
          <div className="grid gap-2 py-4 text-sm sm:grid-cols-2">
            <div><span className="text-slate-400">សិស្ស: </span>{inv.name_kh}{inv.name_en ? ` (${inv.name_en})` : ""}</div>
            <div><span className="text-slate-400">កូដ: </span>{inv.code}</div>
            <div><span className="text-slate-400">ទូរស័ព្ទ: </span>{inv.phone || "-"}</div>
            <div><span className="text-slate-400">ស្ថានភាព: </span><Badge value={status} options="invoiceStatus" /></div>
          </div>
          <table className="w-full text-sm">
            <thead className="border-y border-white/10"><tr><th className="py-2 text-left">បរិយាយ</th><th className="py-2 text-right">ទឹកប្រាក់</th></tr></thead>
            <tbody>
              <tr><td className="py-2">{inv.description}</td><td className="py-2 text-right">{money(inv.amount)}</td></tr>
              {inv.discount > 0 && <tr><td className="py-1 text-slate-400">បញ្ចុះតម្លៃ</td><td className="py-1 text-right">-{money(inv.discount)}</td></tr>}
              <tr className="border-t border-white/10 font-semibold"><td className="py-2">សរុប</td><td className="py-2 text-right">{money(total)}</td></tr>
              <tr><td className="py-1 text-slate-400">បានបង់</td><td className="py-1 text-right text-emerald-300">{money(paid)}</td></tr>
              <tr className="font-semibold"><td className="py-1">នៅជំពាក់</td><td className="py-1 text-right text-amber-300">{money(Math.max(0, bal))}</td></tr>
            </tbody>
          </table>
          {pays.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 text-sm text-slate-400">ប្រវត្តិការទូទាត់</div>
              {pays.map((p) => (
                <div key={p.id} className="flex items-center justify-between border-b border-white/5 py-1.5 text-sm">
                  <span>{p.receipt_no} · {date(p.paid_at)} · <Badge value={p.method} options="method" /> {p.note}</span>
                  <span className="flex items-center gap-3">{money(p.amount)}
                    {session.role === "ADMIN" && (
                      <form action={deletePayment.bind(null, id, p.id)} className="print:hidden"><ConfirmButton className="text-xs text-rose-300">លុប</ConfirmButton></form>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-12 hidden grid-cols-2 gap-8 text-center text-sm print:grid">
            <div>ហត្ថលេខាអ្នកបង់ប្រាក់<div className="mt-14 border-t border-slate-400" /></div>
            <div>ហត្ថលេខាបេឡាករ<div className="mt-14 border-t border-slate-400" /></div>
          </div>
        </div>
        {bal > 0 && !inv.cancelled && (
          <Card title="ទទួលការទូទាត់" className="h-fit print:hidden">
            <form action={addPayment.bind(null, id)} className="space-y-3">
              <label className="block"><span className="mb-1 block text-xs text-slate-400">ទឹកប្រាក់ ($)</span>
                <input name="amount" type="number" step="any" defaultValue={bal} max={bal} required className={input} /></label>
              <label className="block"><span className="mb-1 block text-xs text-slate-400">មធ្យោបាយ</span>
                <select name="method" className={input}>{optionList("method").map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label className="block"><span className="mb-1 block text-xs text-slate-400">កាលបរិច្ឆេទ</span>
                <input name="paid_at" type="date" defaultValue={todayISO()} className={input} /></label>
              <label className="block"><span className="mb-1 block text-xs text-slate-400">កំណត់ចំណាំ</span>
                <input name="note" className={input} /></label>
              <button className={`${btnPrimary} w-full justify-center`}>💵 រក្សាទុកការទូទាត់</button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
