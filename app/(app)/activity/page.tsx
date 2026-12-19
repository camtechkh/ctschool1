import { sql } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { getPeriod } from "@/lib/period";
import { Card, PageHeader, Stat, input, th, td } from "@/components/ui";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";
import PeriodFilter from "@/components/PeriodFilter";

export default async function Activity({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession(["ADMIN"]);
  const sp = await searchParams;
  const per = getPeriod(sp, "week");
  const users = await sql<any>("SELECT id, name FROM users ORDER BY name");
  const uid = Number(sp.user || 0);
  const rows = await sql<any>(
    `SELECT * FROM activity_logs WHERE at >= $1::date AND at < $2::date + 1 AND ($3::int = 0 OR user_id=$3) ORDER BY id DESC LIMIT 1000`,
    [per.from, per.to, uid]
  );
  const byUser = await sql<any>(
    `SELECT u.name, u.role, u.last_login_at, COALESCE(u.login_count,0) AS logins,
       COUNT(a.*) FILTER (WHERE a.at >= $1::date AND a.at < $2::date + 1)::int AS actions
     FROM users u LEFT JOIN activity_logs a ON a.user_id=u.id GROUP BY u.id ORDER BY actions DESC`, [per.from, per.to]
  );
  const fmt = (v: string | Date | null) => v ? new Date(v).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh", dateStyle: "medium", timeStyle: "short" }) : "-";
  return (
    <div className="space-y-4">
      <PageHeader title="ព័ត៌មានប្រើប្រាស់ / ប្រវត្តិសកម្មភាព" sub="🏛️ អ្នកណាចូលប្រព័ន្ធ និងធ្វើអ្វីខ្លះ">
        <ExportBar target="act-area" filename="Activity_Log" title="ប្រវត្តិសកម្មភាពអ្នកប្រើប្រាស់" landscape />
      </PageHeader>
      <PeriodFilter path="/activity" period={per} keep={{ user: sp.user }}>
        <select name="user" defaultValue={uid || ""} className={`${input} !w-auto`}>
          <option value="">អ្នកប្រើប្រាស់ទាំងអស់</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </PeriodFilter>
      <div id="act-area" className="space-y-4">
        <ReportHeader title="ប្រវត្តិសកម្មភាពអ្នកប្រើប្រាស់" sub={`${per.from} → ${per.to}`} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="សកម្មភាពសរុប" value={rows.length} icon="📊" tone="blue" />
          <Stat label="ការចូលប្រព័ន្ធ" value={rows.filter((r) => r.action === "ចូលប្រព័ន្ធ").length} icon="🔑" tone="green" />
          <Stat label="អ្នកប្រើសកម្ម" value={new Set(rows.map((r) => r.user_id)).size} icon="👤" tone="violet" />
          <Stat label="ការលុប" value={rows.filter((r) => r.action.startsWith("លុប")).length} icon="🗑️" tone="red" />
        </div>
        <Card title="តាមអ្នកប្រើប្រាស់">
          <table className="w-full"><thead><tr><th className={th}>ឈ្មោះ</th><th className={th}>ចូលចុងក្រោយ</th><th className={th}>ចំនួនដងចូលសរុប</th><th className={th}>សកម្មភាព (រយៈពេលនេះ)</th></tr></thead>
            <tbody className="divide-y divide-white/5">{byUser.map((u) => <tr key={u.name}><td className={td}>{u.name}</td><td className={td}>{fmt(u.last_login_at)}</td><td className={td}>{u.logins}</td><td className={td}>{u.actions}</td></tr>)}</tbody></table>
        </Card>
        <Card title="ប្រវត្តិលម្អិត">
          <div className="overflow-x-auto">
            <table className="w-full"><thead className="border-b border-white/10"><tr><th className={th}>ពេលវេលា</th><th className={th}>អ្នកប្រើ</th><th className={th}>សកម្មភាព</th><th className={th}>លម្អិត</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {rows.map((r) => <tr key={r.id}><td className={`${td} whitespace-nowrap text-xs`}>{fmt(r.at)}</td><td className={td}>{r.user_name}</td><td className={td}>{r.action}</td><td className={`${td} text-xs`}>{r.detail}</td></tr>)}
                {!rows.length && <tr><td colSpan={4} className="py-6 text-center text-sm text-slate-500">មិនមានសកម្មភាព</td></tr>}
              </tbody></table>
          </div>
        </Card>
      </div>
    </div>
  );
}
