import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import { requireSession } from "@/lib/auth";
import { logout } from "@/lib/actions";
import { one } from "@/lib/db";
import { OPTIONS } from "@/lib/options";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const set = await one<any>("SELECT school_name FROM settings WHERE id=1");
  return (
    <div className="flex min-h-screen">
      <Sidebar role={s.role} schoolName={set?.school_name || "សាលា"} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-end gap-3 border-b border-white/10 px-4 py-3 pl-16 lg:pl-4 print:hidden">
          <Link href="/settings" className="text-right text-sm leading-tight">
            <div className="text-slate-100">{s.name}</div>
            <div className="text-xs text-slate-400">{OPTIONS.role[s.role]?.[0]}</div>
          </Link>
          <form action={logout}>
            <button className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-300 hover:bg-white/5">ចាកចេញ</button>
          </form>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
        <footer className="border-t border-white/10 px-6 py-3 text-xs text-slate-500 print:hidden">
          © Camtech (ខេមធិច) · <a className="hover:text-slate-300" href="https://www.facebook.com/camtechkh" target="_blank">Facebook</a> ·{" "}
          <a className="hover:text-slate-300" href="https://t.me/camtechsupport" target="_blank">Telegram</a> · 096 43 88 547
        </footer>
      </div>
    </div>
  );
}
