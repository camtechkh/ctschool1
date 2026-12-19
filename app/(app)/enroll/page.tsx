import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { enrollNew } from "@/lib/actions";
import { money } from "@/lib/format";
import { optionList } from "@/lib/options";
import { Card, Flash, PageHeader, btnPrimary, input } from "@/components/ui";

export default async function EnrollPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession(["ADMIN", "STAFF"]);
  const sp = await searchParams;
  const lead = sp.lead ? await one<any>("SELECT * FROM leads WHERE id=$1", [Number(sp.lead)]) : null;
  const classes = await sql<any>(
    `SELECT c.id, c.name, c.course_id, co.fee, (SELECT COUNT(*) FROM enrollments e WHERE e.class_id=c.id) AS size
     FROM classes c JOIN courses co ON co.id=c.course_id WHERE c.status<>'DONE' ORDER BY (c.course_id = $1) DESC, c.name`, [lead?.course_id ?? 0]
  );
  const L = (t: string, el: React.ReactNode, full = false) => (
    <label className={`block ${full ? "md:col-span-2" : ""}`}><span className="mb-1 block text-xs text-slate-400">{t}</span>{el}</label>
  );
  return (
    <div className="max-w-4xl">
      <PageHeader title="ចុះឈ្មោះសិស្សថ្មី" sub="📣 ទីផ្សារ និងចុះឈ្មោះ · New Enrollment — បង្កើតសិស្ស + បញ្ចូលថ្នាក់ + វិក្កយបត្រ ក្នុងពេលតែមួយ" />
      <Flash sp={sp} />
      {lead && <div className="mb-4 rounded-lg bg-sky-500/10 px-4 py-2 text-sm text-sky-300">ចុះឈ្មោះពី Lead: {lead.name} ({lead.phone})</div>}
      <form action={enrollNew} className="space-y-4">
        {lead && <input type="hidden" name="lead_id" value={lead.id} />}
        <Card title="① ព័ត៌មានសិស្ស">
          <div className="grid gap-3 md:grid-cols-2">
            {L("ឈ្មោះ (ខ្មែរ) *", <input name="name_kh" required defaultValue={lead?.name} className={input} />)}
            {L("ឈ្មោះ (ឡាតាំង)", <input name="name_en" className={input} />)}
            {L("ភេទ", <select name="gender" className={input}>{optionList("gender").map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
            {L("ទូរស័ព្ទ", <input name="phone" defaultValue={lead?.phone} className={input} />)}
            {L("អាសយដ្ឋាន", <input name="address" className={input} />, true)}
            {L("ឈ្មោះអាណាព្យាបាល", <input name="parent_name" className={input} />)}
            {L("ទូរស័ព្ទអាណាព្យាបាល", <input name="parent_phone" className={input} />)}
          </div>
        </Card>
        <Card title="② ថ្នាក់ និងការបង់ប្រាក់">
          <div className="grid gap-3 md:grid-cols-2">
            {L("ថ្នាក់រៀន (ចេញវិក្កយបត្រតាមតម្លៃវគ្គ)", (
              <select name="class_id" className={input} defaultValue="">
                <option value="">— មិនទាន់ជ្រើស —</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name} · {money(c.fee)} · {c.size} នាក់</option>)}
              </select>
            ), true)}
            {L("បង់ប្រាក់ឥឡូវ ($) — 0 = មិនទាន់បង់", <input name="pay" type="number" step="any" min={0} defaultValue={0} className={input} />)}
            {L("មធ្យោបាយ", <select name="method" className={input}>{optionList("method").map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
          </div>
        </Card>
        <button className={btnPrimary}>✅ ចុះឈ្មោះ</button>
      </form>
    </div>
  );
}
