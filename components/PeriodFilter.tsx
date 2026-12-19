import Link from "next/link";
import { PERIODS, type Period } from "@/lib/period";
import { input, btnGhost } from "./ui";

// Quick period buttons + date range + optional extra selects (passed as children)
export default function PeriodFilter({ path, period, keep = {}, children }: {
  path: string; period: Period; keep?: Record<string, string | undefined>; children?: React.ReactNode;
}) {
  const qs = (p: string) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(keep)) if (v) u.set(k, v);
    u.set("p", p);
    return `${path}?${u}`;
  };
  return (
    <div className="mb-4 space-y-2 print:hidden">
      <div className="flex flex-wrap gap-1.5">
        {PERIODS.map(([k, l]) => (
          <Link key={k} href={qs(k)} className={`rounded-lg px-3 py-1.5 text-sm ${period.key === k ? "bg-brand-500 text-white" : "border border-white/10 text-slate-300 hover:bg-white/5"}`}>{l}</Link>
        ))}
      </div>
      <form className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-400">ពីថ្ងៃ</span>
        <input type="date" name="from" defaultValue={period.from} className={`${input} !w-auto`} />
        <span className="text-xs text-slate-400">ដល់ថ្ងៃ</span>
        <input type="date" name="to" defaultValue={period.to} className={`${input} !w-auto`} />
        {children}
        <button className={btnGhost}>🔍 ត្រង</button>
      </form>
    </div>
  );
}
