import { one } from "@/lib/db";
import { date } from "@/lib/format";

// Shown only in Print / PDF / image exports
export default async function ReportHeader({ title, sub }: { title: string; sub?: string }) {
  const s = await one<any>("SELECT school_name, school_name_en, address, phone, logo FROM settings WHERE id=1");
  return (
    <div className="export-only mb-4 border-b pb-3 text-center">
      <div className="flex items-center justify-center gap-3">
        {s?.logo && <img src={s.logo} alt="" className="h-14 w-14 object-contain" />}
        <div>
          <div className="text-lg font-bold">{s?.school_name}</div>
          <div className="text-xs">{s?.school_name_en} · {s?.address} · {s?.phone}</div>
        </div>
      </div>
      <div className="mt-2 text-base font-semibold">{title}</div>
      {sub && <div className="text-xs">{sub}</div>}
      <div className="text-[10px]">បោះពុម្ពថ្ងៃ {date(new Date().toISOString())}</div>
    </div>
  );
}
