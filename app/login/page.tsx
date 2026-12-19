import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { MODULES } from "@/lib/modules";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSession()) redirect("/dashboard");
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-center bg-gradient-to-br from-brand-700 to-[#0b0f14] p-12 lg:flex">
        <div className="text-4xl">🏫</div>
        <h1 className="mt-4 text-3xl font-semibold text-white">ប្រព័ន្ធគ្រប់គ្រងសាលា</h1>
        <p className="mt-1 text-slate-300">School Management System</p>
        <div className="mt-10 grid grid-cols-2 gap-3">
          {MODULES.map((m) => (
            <div key={m.key} className="rounded-lg bg-white/5 px-3 py-2 text-sm text-slate-200">
              {m.icon} {m.kh}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <h2 className="mb-1 text-2xl font-semibold text-white">ចូលប្រើប្រព័ន្ធ</h2>
          <p className="mb-6 text-sm text-slate-400">សូមបញ្ចូលគណនីរបស់អ្នក</p>
          <LoginForm />
          <p className="mt-8 text-center text-xs text-slate-500">© Camtech · ខេមធិច · 096 43 88 547</p>
        </div>
      </div>
    </main>
  );
}
