"use client";
import { useMemo, useState } from "react";
import { createStudent } from "@/lib/actions2";
import { OPTIONS } from "@/lib/options";
import PhotoInput from "@/components/PhotoInput";

const input = "w-full rounded-lg border border-white/10 bg-[#0d1117] px-3 py-2 text-sm text-slate-100 outline-none focus:border-brand-400";
const L = ({ t, children, full }: { t: string; children: React.ReactNode; full?: boolean }) => (
  <label className={`block ${full ? "md:col-span-2" : ""}`}><span className="mb-1 block text-xs text-slate-400">{t}</span>{children}</label>
);
const card = "rounded-xl border border-white/10 bg-[#161b22] p-4";

export default function NewStudentForm({ classes, lead }: { classes: any[]; lead: any }) {
  const [classId, setClassId] = useState<string>(() => {
    const c = lead?.course_id ? classes.find((x) => x.course_id === lead.course_id && x.open_enroll) : null;
    return c ? String(c.id) : "";
  });
  const [plan, setPlan] = useState("FULL");
  const cls = useMemo(() => classes.find((c) => String(c.id) === classId), [classId, classes]);
  const [fee, setFee] = useState<number | "">("");
  const [discount, setDiscount] = useState(0);
  const [months, setMonths] = useState(3);
  const realFee = fee === "" ? cls?.fee ?? 0 : Number(fee);
  const total = Math.max(0, realFee - discount);
  const [busy, setBusy] = useState(false);
  return (
    <form action={createStudent} onSubmit={() => setBusy(true)} className="space-y-4">
      {lead && <input type="hidden" name="lead_id" value={lead.id} />}
      <section className={card}>
        <h2 className="mb-3 font-medium text-slate-200">① ព័ត៌មានសិស្ស</h2>
        <div className="mb-4"><PhotoInput label="ជ្រើសរូបថតសិស្ស (សម្រាប់កាត)" /></div>
        <div className="grid gap-3 md:grid-cols-2">
          <L t="ឈ្មោះពេញ (ខ្មែរ) *"><input name="name_kh" required defaultValue={lead?.name} className={input} /></L>
          <L t="ឈ្មោះ (ឡាតាំង)"><input name="name_en" className={input} /></L>
          <L t="ភេទ"><select name="gender" className={input}><option value="M">ប្រុស</option><option value="F">ស្រី</option></select></L>
          <L t="ថ្ងៃខែឆ្នាំកំណើត"><input type="date" name="dob" className={input} /></L>
          <L t="លេខទូរស័ព្ទ"><input name="phone" defaultValue={lead?.phone} className={input} /></L>
          <L t="អ៊ីមែល"><input type="email" name="email" className={input} /></L>
          <L t="អាសយដ្ឋាន" full><input name="address" className={input} /></L>
          <L t="ឈ្មោះអាណាព្យាបាល"><input name="parent_name" className={input} /></L>
          <L t="ទូរស័ព្ទអាណាព្យាបាល"><input name="parent_phone" className={input} /></L>
          <L t="ស្ថានភាព *"><select name="status" className={input}>{Object.entries(OPTIONS.studentStatus).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></L>
          <L t="ថ្ងៃចុះឈ្មោះ"><input type="date" name="registered_at" defaultValue={new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)} className={input} /></L>
          <L t="កំណត់ចំណាំ" full><textarea name="note" rows={2} className={input} /></L>
        </div>
        <p className="mt-3 text-xs text-slate-500">✈️ Telegram អាណាព្យាបាល: ក្រោយរក្សាទុក នឹងមានតំណ/QR ក្នុងទំព័រសិស្ស ឱ្យអាណាព្យាបាលចុចភ្ជាប់ដោយខ្លួនឯង។</p>
      </section>

      <section className={card}>
        <h2 className="mb-3 font-medium text-slate-200">② ចុះឈ្មោះថ្នាក់រៀន និងទូទាត់ (ស្រេចចិត្ត)</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <L t="ថ្នាក់រៀន (បើទុកទទេ សិស្សនឹងមិនចូលថ្នាក់ណាមួយទេ)" full>
            <select name="class_id" value={classId} onChange={(e) => { setClassId(e.target.value); setFee(""); }} className={input}>
              <option value="">— មិនទាន់ជ្រើស —</option>
              {classes.map((c) => {
                const full = c.capacity && c.size >= c.capacity;
                return <option key={c.id} value={c.id} disabled={!!full || !c.open_enroll}>{c.name} · ${c.fee} · {c.size}/{c.capacity}{full ? " (ពេញ)" : !c.open_enroll ? " (បិទចុះឈ្មោះ)" : ""}</option>;
              })}
            </select>
          </L>
          {cls && (
            <>
              <L t="ការទូទាត់">
                <select name="plan" value={plan} onChange={(e) => setPlan(e.target.value)} className={input}>
                  {Object.entries(OPTIONS.plan).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </L>
              {plan !== "FREE" && (
                <>
                  <L t={`តម្លៃសិក្សា ($) — វគ្គ: ${cls.course}`}><input name="fee" type="number" step="any" value={fee === "" ? cls.fee : fee} onChange={(e) => setFee(e.target.value === "" ? "" : Number(e.target.value))} className={input} /></L>
                  <L t="បញ្ចុះតម្លៃ ($)"><input name="discount" type="number" step="any" value={discount} onChange={(e) => setDiscount(Number(e.target.value) || 0)} className={input} /></L>
                </>
              )}
              {plan === "PARTIAL" && <L t="បង់ឥឡូវ ($)"><input name="pay" type="number" step="any" min={0} max={total} defaultValue={Math.round(total / 2)} className={input} /></L>}
              {plan === "MONTHLY" && (
                <>
                  <L t="ចំនួនខែ"><input name="months" type="number" min={1} max={24} value={months} onChange={(e) => setMonths(Number(e.target.value) || 1)} className={input} /></L>
                  <L t="ទឹកប្រាក់ក្នុងមួយខែ ($)"><input name="monthly" type="number" step="any" defaultValue={Math.round((total / months) * 100) / 100} key={`${total}-${months}`} className={input} /></L>
                  <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" name="pay_first" defaultChecked /> បង់ខែទី ១ ឥឡូវ</label>
                </>
              )}
              {(plan === "UNPAID" || plan === "PARTIAL") && <L t="ថ្ងៃកំណត់បង់"><input type="date" name="due_date" className={input} /></L>}
              {plan !== "FREE" && plan !== "UNPAID" && (
                <L t="មធ្យោបាយបង់ប្រាក់"><select name="method" className={input}>{Object.entries(OPTIONS.method).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></L>
              )}
              <div className="rounded-lg bg-white/5 p-3 text-sm text-slate-300 md:col-span-2">
                {plan === "FREE" ? "សិស្សនេះរៀន Free — មិនចេញវិក្កយបត្រ" :
                  plan === "MONTHLY" ? `ចេញវិក្កយបត្រ ${months} ខែ (ខែម្តងៗ) សរុប $${total.toFixed(2)}` :
                    plan === "FULL" ? `ចេញវិក្កយបត្រ $${total.toFixed(2)} ហើយបង់ពេញ` :
                      plan === "PARTIAL" ? `ចេញវិក្កយបត្រ $${total.toFixed(2)} ហើយបង់ខ្លះ` : `ចេញវិក្កយបត្រ $${total.toFixed(2)} (មិនទាន់បង់)`}
              </div>
            </>
          )}
        </div>
      </section>
      <button disabled={busy} className="rounded-lg bg-brand-500 px-5 py-2.5 font-medium text-white hover:bg-brand-600 disabled:opacity-60">{busy ? "កំពុងរក្សាទុក..." : "✅ បង្កើតសិស្សថ្មី"}</button>
    </form>
  );
}
