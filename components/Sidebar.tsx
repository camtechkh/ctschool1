"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MODULES, canSee } from "@/lib/modules";

export default function Sidebar({ role, schoolName }: { role: string; schoolName: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => path === href || (href !== "/dashboard" && href !== "/students" && path.startsWith(href + "/")) || (href === "/students" && /^\/students\/\d+/.test(path));
  const nav = (
    <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-6">
      <Link href="/dashboard" onClick={() => setOpen(false)}
        className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${path === "/dashboard" ? "bg-white text-slate-900" : "text-slate-300 hover:bg-white/5"}`}>
        🏠 ផ្ទាំងគ្រប់គ្រង
      </Link>
      {MODULES.map((m) => {
        const items = m.items.filter((i) => canSee(i, role));
        if (!items.length) return null;
        return (
          <div key={m.key}>
            <div className="mb-1 flex items-center gap-1.5 px-3 text-[11px] uppercase tracking-wide text-slate-500">
              <span>{m.icon}</span> {m.kh}
            </div>
            {items.map((i) => (
              <Link key={m.key + i.href} href={i.href} onClick={() => setOpen(false)}
                className={`block rounded-lg px-3 py-1.5 pl-8 text-sm ${active(i.href) ? "bg-brand-500/20 text-white" : "text-slate-300 hover:bg-white/5"}`}>
                {i.label}
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
  const brand = (
    <div className="flex items-center gap-2 px-4 py-4">
      <div className="grid h-9 w-9 place-items-center rounded-lg bg-brand-500 text-lg">🏫</div>
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-white">{schoolName}</div>
        <div className="text-[11px] text-slate-400">School Management</div>
      </div>
    </div>
  );
  return (
    <>
      <button className="fixed left-3 top-3 z-40 rounded-lg border border-white/10 bg-[#161b22] px-3 py-2 text-white lg:hidden print:hidden" onClick={() => setOpen(true)}>☰</button>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/10 bg-[#0d1117] lg:flex print:hidden">{brand}{nav}</aside>
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden" onClick={() => setOpen(false)}>
          <aside className="flex h-full w-72 flex-col bg-[#0d1117]" onClick={(e) => e.stopPropagation()}>{brand}{nav}</aside>
          <div className="flex-1 bg-black/60" />
        </div>
      )}
    </>
  );
}
