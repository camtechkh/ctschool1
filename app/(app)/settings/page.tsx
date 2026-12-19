import { one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { saveSettings, changePassword } from "@/lib/actions";
import { Card, Flash, PageHeader, btnPrimary, input } from "@/components/ui";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireSession();
  const sp = await searchParams;
  const set = await one<any>("SELECT * FROM settings WHERE id=1");
  const F = (name: string, label: string) => (
    <label className="block"><span className="mb-1 block text-xs text-slate-400">{label}</span><input name={name} defaultValue={set?.[name] ?? ""} className={input} /></label>
  );
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="ការកំណត់" sub="🏛️ គ្រប់គ្រងរដ្ឋបាល · Settings" />
      <Flash sp={sp} />
      {s.role === "ADMIN" && (
        <Card title="ព័ត៌មានសាលា">
          <form action={saveSettings} className="grid gap-3 md:grid-cols-2">
            {F("school_name", "ឈ្មោះសាលា (ខ្មែរ)")}{F("school_name_en", "ឈ្មោះសាលា (English)")}
            {F("phone", "ទូរស័ព្ទ")}{F("email", "អ៊ីមែល")}
            {F("address", "អាសយដ្ឋាន")}{F("academic_year", "ឆ្នាំសិក្សា")}
            <div className="md:col-span-2"><button className={btnPrimary}>💾 រក្សាទុក</button></div>
          </form>
        </Card>
      )}
      <Card title={`ប្តូរពាក្យសម្ងាត់ (${s.email})`}>
        <form action={changePassword} className="grid gap-3 md:grid-cols-2">
          <label className="block"><span className="mb-1 block text-xs text-slate-400">ពាក្យសម្ងាត់បច្ចុប្បន្ន</span><input name="current" type="password" required className={input} /></label>
          <label className="block"><span className="mb-1 block text-xs text-slate-400">ពាក្យសម្ងាត់ថ្មី (≥ 6 តួ)</span><input name="new" type="password" required minLength={6} className={input} /></label>
          <div className="md:col-span-2"><button className={btnPrimary}>🔑 ប្តូរ</button></div>
        </form>
      </Card>
    </div>
  );
}
