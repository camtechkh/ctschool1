"use client";
import { useActionState } from "react";
import { login } from "@/lib/actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined as { error?: string; email?: string } | undefined);
  const input = "w-full rounded-lg border border-white/10 bg-[#0d1117] px-3 py-2.5 text-sm outline-none focus:border-brand-400";
  return (
    <form action={action} className="space-y-4">
      {state?.error && <div className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">⚠ {state.error}</div>}
      <div>
        <label className="mb-1 block text-sm text-slate-300">អ៊ីមែល</label>
        <input key={state?.email} name="email" type="email" required defaultValue={state?.email} className={input} placeholder="admin@example.com" />
      </div>
      <div>
        <label className="mb-1 block text-sm text-slate-300">ពាក្យសម្ងាត់</label>
        <input name="password" type="password" required className={input} />
      </div>
      <button disabled={pending} className="w-full rounded-lg bg-brand-500 py-2.5 font-medium text-white hover:bg-brand-600 disabled:opacity-60">
        {pending ? "កំពុងចូល..." : "ចូលប្រព័ន្ធ"}
      </button>
    </form>
  );
}
