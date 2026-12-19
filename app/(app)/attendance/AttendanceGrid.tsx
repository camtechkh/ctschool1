"use client";
import { useState } from "react";
import { saveAttendanceMonth } from "@/lib/actions2";
import ExportBar from "@/components/ExportBar";

const CYCLE = ["", "P", "A", "L", "E"];
const STYLE: Record<string, string> = {
  P: "bg-emerald-500/25 text-emerald-200", A: "bg-rose-500/30 text-rose-200", L: "bg-amber-500/25 text-amber-200", E: "bg-sky-500/25 text-sky-200", "": "text-slate-600",
};
const LABEL: Record<string, string> = { P: "✓", A: "A", L: "L", E: "E", "": "·" };

export default function AttendanceGrid({ classId, month, days, students, initial, title, sub, today, canNotify, notifyDefault, action, nameLabel = "ឈ្មោះ", filename }: {
  classId?: number; month: string; days: { iso: string; d: number; dow: string; weekend: boolean }[];
  students: { id: number | string; code: string; name_kh: string; status: string; telegram_chat_id?: string; extra?: string }[];
  initial: Record<string, string>; title: string; sub: string; today: string; canNotify: boolean; notifyDefault: boolean;
  action?: (fd: FormData) => Promise<void>; nameLabel?: string; filename?: string;
}) {
  const [map, setMap] = useState(initial);
  const [dirty, setDirty] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => { setMap((m) => ({ ...m, [k]: v })); setDirty((d) => ({ ...d, [k]: v })); };
  const cycle = (k: string) => set(k, CYCLE[(CYCLE.indexOf(map[k] || "") + 1) % CYCLE.length]);
  const allDay = (iso: string, v: string) => students.forEach((s) => set(`${s.id}|${iso}`, v));
  const count = (sid: number | string, v: string) => days.filter((d) => map[`${sid}|${d.iso}`] === v).length;
  const nDirty = Object.keys(dirty).length;
  return (
    <div className="rounded-xl border border-white/10 bg-[#161b22] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap gap-2 text-xs">
          {(["P", "A", "L", "E"] as const).map((k) => <span key={k} className={`rounded px-2 py-1 ${STYLE[k]}`}>{LABEL[k]} = {{ P: "វត្តមាន", A: "អវត្តមាន", L: "យឺត", E: "ច្បាប់" }[k]}</span>)}
          <span className="text-slate-500">ចុចលើក្រឡាដើម្បីប្តូរ · ចុចលើថ្ងៃ ដើម្បីដាក់វត្តមានទាំងអស់</span>
        </div>
        <ExportBar target="att-grid" filename={filename || `Attendance_${month}`} title={`${title} ${month}`} landscape share />
      </div>
      <div id="att-grid" className="overflow-x-auto">
        <div className="mb-2">
          <div className="font-semibold text-white">{title}</div>
          <div className="text-xs text-slate-400">{sub}</div>
        </div>
        <table className="border-collapse text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-[#161b22] px-2 py-1 text-left text-slate-400">#</th>
              <th className="sticky left-6 z-10 min-w-[150px] bg-[#161b22] px-2 py-1 text-left text-slate-400">{nameLabel}</th>
              {days.map((d) => (
                <th key={d.iso} className={`px-0.5 py-1 text-center font-normal ${d.iso === today ? "text-sky-300" : d.weekend ? "text-rose-300/70" : "text-slate-400"}`}>
                  <button type="button" title="ដាក់វត្តមានទាំងអស់" onClick={() => allDay(d.iso, "P")} className="w-7 leading-tight hover:text-white">
                    <div>{d.dow}</div><div className="font-semibold">{d.d}</div>
                  </button>
                </th>
              ))}
              <th className="px-1 text-emerald-300">P</th><th className="px-1 text-rose-300">A</th><th className="px-1 text-amber-300">L</th><th className="px-1 text-sky-300">E</th><th className="px-1 text-slate-300">%</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s, i) => {
              const p = count(s.id, "P"), a = count(s.id, "A"), l = count(s.id, "L"), e = count(s.id, "E");
              const tot = p + a + l + e;
              return (
                <tr key={s.id} className="border-t border-white/5">
                  <td className="sticky left-0 bg-[#161b22] px-2 text-slate-500">{i + 1}</td>
                  <td className="sticky left-6 bg-[#161b22] whitespace-nowrap px-2 py-1 text-slate-200">{s.name_kh}{s.extra && <span className="ml-1 text-[10px] text-slate-500">{s.extra}</span>}{s.status !== "STUDYING" && s.status !== "ACTIVE" && <span className="ml-1 text-[10px] text-slate-500">({s.status})</span>}</td>
                  {days.map((d) => {
                    const k = `${s.id}|${d.iso}`;
                    const v = map[k] || "";
                    return (
                      <td key={d.iso} className="p-0.5">
                        <button type="button" onClick={() => cycle(k)} className={`h-7 w-7 rounded text-[11px] font-semibold ${STYLE[v]} ${dirty[k] !== undefined ? "ring-1 ring-white/40" : ""}`}>{LABEL[v]}</button>
                      </td>
                    );
                  })}
                  <td className="px-1 text-center text-emerald-300">{p}</td><td className="px-1 text-center text-rose-300">{a}</td>
                  <td className="px-1 text-center text-amber-300">{l}</td><td className="px-1 text-center text-sky-300">{e}</td>
                  <td className="px-1 text-center text-slate-300">{tot ? Math.round((100 * (p + l)) / tot) + "%" : "-"}</td>
                </tr>
              );
            })}
            {!students.length && <tr><td colSpan={days.length + 7} className="py-8 text-center text-slate-500">ថ្នាក់នេះមិនទាន់មានសិស្ស</td></tr>}
          </tbody>
        </table>
      </div>
      <form action={action ?? saveAttendanceMonth.bind(null, classId!, month)} onSubmit={() => setBusy(true)} className="mt-4 flex flex-wrap items-center gap-3 print:hidden">
        <input type="hidden" name="data" value={JSON.stringify(dirty)} />
        <button disabled={!nDirty || busy} className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50">
          💾 រក្សាទុកវត្តមាន {nDirty > 0 && `(${nDirty})`}
        </button>
        {canNotify && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" name="notify" defaultChecked={notifyDefault} /> ✈️ ផ្ញើដំណឹងទៅអាណាព្យាបាល ពេលសិស្សអវត្តមានថ្ងៃនេះ
          </label>
        )}
      </form>
    </div>
  );
}
