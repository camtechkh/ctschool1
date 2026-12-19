import Link from "next/link";
import { OPTIONS } from "@/lib/options";

export function Badge({ value, options }: { value: string | null | undefined; options: string }) {
  if (!value) return <span className="text-slate-500">-</span>;
  const o = OPTIONS[options]?.[value];
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs ring-1 ${o?.[1] ?? "bg-slate-500/15 text-slate-300 ring-slate-500/30"}`}>
      {o?.[0] ?? value}
    </span>
  );
}

export function Flash({ sp }: { sp: Record<string, string | undefined> }) {
  if (sp.ok) return <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">✓ {sp.ok}</div>;
  if (sp.err) return <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">⚠ {sp.err}</div>;
  return null;
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-white">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-slate-400">{sub}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Card({ title, children, right, className = "" }: { title?: string; children: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-white/10 bg-[#161b22] p-4 ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="font-medium text-slate-200">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, icon, tone = "slate", href }: { label: string; value: string | number; icon: string; tone?: string; href?: string }) {
  const tones: Record<string, string> = {
    slate: "bg-slate-500/15 text-slate-300", blue: "bg-sky-500/15 text-sky-300", green: "bg-emerald-500/15 text-emerald-300",
    amber: "bg-amber-500/15 text-amber-300", red: "bg-rose-500/15 text-rose-300", violet: "bg-violet-500/15 text-violet-300",
  };
  const body = (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#161b22] p-4 transition hover:border-white/20">
      <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-lg ${tones[tone]}`}>{icon}</div>
      <div className="min-w-0">
        <div className="truncate text-xs text-slate-400">{label}</div>
        <div className="text-xl font-semibold text-white">{value}</div>
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export const btn = "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition";
export const btnPrimary = `${btn} bg-brand-500 text-white hover:bg-brand-600`;
export const btnGhost = `${btn} border border-white/10 text-slate-200 hover:bg-white/5`;
export const input = "w-full rounded-lg border border-white/10 bg-[#0d1117] px-3 py-2 text-sm text-slate-100 outline-none focus:border-brand-400";
export const th = "whitespace-nowrap px-3 py-2.5 text-left text-xs font-medium text-slate-400";
export const td = "px-3 py-2.5 text-sm text-slate-200";
