import { one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { saveSettings, changePassword } from "@/lib/actions";
import { saveTelegramSettings, saveLogo } from "@/lib/actions2";
import { Card, Flash, PageHeader, btnPrimary, input } from "@/components/ui";
import PhotoInput from "@/components/PhotoInput";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = await requireSession();
  const sp = await searchParams;
  const set = await one<any>("SELECT * FROM settings WHERE id=1");
  const F = (name: string, label: string) => (
    <label className="block"><span className="mb-1 block text-xs text-slate-400">{label}</span><input name={name} defaultValue={set?.[name] ?? ""} className={input} /></label>
  );
  return (
    <div className="max-w-4xl space-y-4">
      <PageHeader title="ការកំណត់" sub="🏛️ គ្រប់គ្រងរដ្ឋបាល · Settings" />
      <Flash sp={sp} />
      {s.role === "ADMIN" && (
        <>
          <Card title="🏫 ព័ត៌មានសាលា (បង្ហាញលើវិក្កយបត្រ កាត របាយការណ៍)">
            <form action={saveSettings} className="grid gap-3 md:grid-cols-2">
              {F("school_name", "ឈ្មោះសាលា (ខ្មែរ)")}{F("school_name_en", "ឈ្មោះសាលា (English)")}
              {F("phone", "ទូរស័ព្ទ")}{F("email", "អ៊ីមែល")}
              {F("address", "អាសយដ្ឋាន")}{F("academic_year", "ឆ្នាំសិក្សា")}
              {F("signer_name", "ឈ្មោះអ្នកចុះហត្ថលេខា (កាត/វិញ្ញាបនបត្រ)")}{F("signer_title", "តួនាទីអ្នកចុះហត្ថលេខា")}
              <div className="md:col-span-2"><button className={btnPrimary}>💾 រក្សាទុក</button></div>
            </form>
          </Card>
          <Card title="🖼️ ឡូហ្គោសាលា">
            <form action={saveLogo} className="flex flex-wrap items-center gap-4">
              <PhotoInput name="logo" initial={set?.logo || ""} size={400} label="ជ្រើសឡូហ្គោ (PNG)" round={false} />
              <button className={btnPrimary}>💾 រក្សាទុកឡូហ្គោ</button>
            </form>
          </Card>
          <Card title="✈️ Telegram Bot (ផ្ញើដំណឹងទៅឪពុកម្តាយ)">
            <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-slate-300">
              <li>បើក Telegram ស្វែងរក <b>@BotFather</b> → ផ្ញើ <code>/newbot</code> → ដាក់ឈ្មោះ Bot (ឧ. School Notify) → យក <b>Token</b></li>
              <li>បិទភ្ជាប់ Token ខាងក្រោម រួចចុច «រក្សាទុក និងភ្ជាប់» (ប្រព័ន្ធនឹងភ្ជាប់ Webhook ដោយស្វ័យប្រវត្តិ)</li>
              <li>ក្នុងទំព័រសិស្សនីមួយៗ មាន QR/តំណ ឱ្យអាណាព្យាបាលស្កេន រួចចុច <b>Start</b> — ភ្ជាប់រួចរាល់</li>
            </ol>
            <form action={saveTelegramSettings} className="space-y-3">
              <label className="block"><span className="mb-1 block text-xs text-slate-400">Bot Token</span>
                <input name="telegram_bot_token" type="password" defaultValue={set?.telegram_bot_token || ""} placeholder="123456789:AAH..." autoComplete="off" className={input} /></label>
              {set?.telegram_bot_username && <p className="text-sm text-emerald-300">✓ បានភ្ជាប់ Bot: <a className="underline" href={`https://t.me/${set.telegram_bot_username}`} target="_blank">@{set.telegram_bot_username}</a></p>}
              <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" name="notify_absent" defaultChecked={set?.notify_absent} /> ធីកជាស្រេច «ផ្ញើដំណឹងអវត្តមាន» ពេលរក្សាទុកវត្តមាន</label>
              <button className={btnPrimary}>💾 រក្សាទុក និងភ្ជាប់</button>
            </form>
          </Card>
        </>
      )}
      <Card title={`🔑 ប្តូរពាក្យសម្ងាត់ (${s.email})`}>
        <form action={changePassword} className="grid gap-3 md:grid-cols-2">
          <label className="block"><span className="mb-1 block text-xs text-slate-400">ពាក្យសម្ងាត់បច្ចុប្បន្ន</span><input name="current" type="password" required className={input} /></label>
          <label className="block"><span className="mb-1 block text-xs text-slate-400">ពាក្យសម្ងាត់ថ្មី (≥ 6 តួ)</span><input name="new" type="password" required minLength={6} className={input} /></label>
          <div className="md:col-span-2"><button className={btnPrimary}>🔑 ប្តូរ</button></div>
        </form>
      </Card>
    </div>
  );
}
