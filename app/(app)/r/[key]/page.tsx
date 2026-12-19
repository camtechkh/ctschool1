import Link from "next/link";
import { notFound } from "next/navigation";
import { RESOURCES, type Field } from "@/lib/resources";
import { MODULES } from "@/lib/modules";
import { optionList, OPTIONS } from "@/lib/options";
import { requireSession } from "@/lib/auth";
import { sql, one } from "@/lib/db";
import { saveRecord, deleteRecord, convertLead } from "@/lib/actions";
import { money, date } from "@/lib/format";
import { Badge, Flash, PageHeader, Card, btnPrimary, btnGhost, input, th, td } from "@/components/ui";
import ConfirmButton from "@/components/ConfirmButton";
import ExportBar from "@/components/ExportBar";
import ReportHeader from "@/components/ReportHeader";

const PAGE = 25;

export default async function ResourcePage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<Record<string, string>> }) {
  const { key } = await params;
  const sp = await searchParams;
  const res = RESOURCES[key];
  if (!res) notFound();
  const session = await requireSession(res.adminOnly ? ["ADMIN"] : undefined);
  const mod = MODULES.find((m) => m.key === res.module)!;

  // ---- list query ----
  const where: string[] = [];
  const vals: unknown[] = [];
  if (sp.q) {
    vals.push(`%${sp.q}%`);
    where.push("(" + res.search.map((c) => `${c} ILIKE $${vals.length}`).join(" OR ") + ")");
  }
  for (const f of res.filters ?? []) {
    if (sp[f.name] && OPTIONS[f.options][sp[f.name]]) {
      vals.push(sp[f.name]);
      where.push(`${f.column} = $${vals.length}`);
    }
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const all = sp.all === "1";
  const page = all ? 1 : Math.max(1, Number(sp.page) || 1);
  const [{ n }] = await sql<{ n: number }>(`SELECT COUNT(*)::int AS n FROM ${res.from} ${w}`, vals);
  const rows = await sql(`SELECT ${res.select} FROM ${res.from} ${w} ORDER BY ${res.orderBy} ${all ? "LIMIT 5000" : `LIMIT ${PAGE} OFFSET ${(page - 1) * PAGE}`}`, vals);
  const pages = all ? 1 : Math.max(1, Math.ceil(n / PAGE));

  // ---- form ----
  const editId = Number(sp.edit || 0);
  const showForm = !!sp.new || !!editId;
  const record = editId ? await one(`SELECT * FROM ${res.table} WHERE id=$1`, [editId]) : null;
  const refOptions: Record<string, { id: number; label: string }[]> = {};
  if (showForm) {
    for (const f of res.fields) {
      if (f.ref) {
        const cur = record?.[f.name];
        refOptions[f.name] = await sql(
          `SELECT id, ${f.ref.label} AS label FROM ${f.ref.table} ${f.ref.where ? `WHERE (${f.ref.where}) OR id=$1` : "WHERE $1::int IS NULL OR TRUE"} ORDER BY 2`,
          [cur ?? null]
        );
      }
    }
  }
  const qs = (extra: Record<string, string | number>) => {
    const p = new URLSearchParams();
    for (const k of ["q", ...(res.filters ?? []).map((f) => f.name)]) if (sp[k]) p.set(k, sp[k]);
    for (const [k, v] of Object.entries(extra)) p.set(k, String(v));
    return `/r/${key}?${p.toString()}`;
  };
  const canDelete = session.role !== "TEACHER";

  return (
    <div>
      <PageHeader title={res.title} sub={`${mod.icon} ${mod.kh} · ${mod.en} — សរុប ${n}`}>
        {!showForm && <Link href={qs({ new: 1 })} className={btnPrimary}>＋ បន្ថែមថ្មី</Link>}
        {key === "leads" && <Link href="/students/new" className={btnGhost}>📝 ចុះឈ្មោះសិស្សថ្មី</Link>}
        {key === "users" && <Link href="/activity" className={btnGhost}>📊 ប្រវត្តិសកម្មភាព</Link>}
        {key === "books" && <Link href="/books" className={btnGhost}>📚 លក់ / ស្តុក / របាយការណ៍</Link>}
        {key === "staff" && <Link href="/staff-attendance" className={btnGhost}>🗓️ កត់ត្រាវត្តមាន</Link>}
        {key === "staff" && <Link href="/salary" className={btnGhost}>💵 របាយការណ៍ប្រាក់ខែ</Link>}
        <ExportBar target="list-area" filename={res.titleEn} title={res.title} landscape={res.columns.length > 6} />
      </PageHeader>
      <Flash sp={sp} />

      {showForm && (
        <Card title={editId ? `កែប្រែ ${res.title}` : `បន្ថែម ${res.title}`} className="mb-5">
          <form action={saveRecord.bind(null, key)} className="grid gap-3 md:grid-cols-2">
            {editId > 0 && <input type="hidden" name="id" value={editId} />}
            {res.fields.map((f) => (
              <FieldInput key={f.name} f={f} value={record?.[f.name]} options={refOptions[f.name]} />
            ))}
            <div className="flex gap-2 md:col-span-2">
              <button className={btnPrimary}>💾 រក្សាទុក</button>
              <Link href={`/r/${key}`} className={btnGhost}>បោះបង់</Link>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <form className="mb-3 flex flex-wrap gap-2">
          <input name="q" defaultValue={sp.q} placeholder="ស្វែងរក..." className={`${input} max-w-xs`} />
          {res.filters?.map((f) => (
            <select key={f.name} name={f.name} defaultValue={sp[f.name] || ""} className={`${input} !w-auto`}>
              <option value="">{f.label}: ទាំងអស់</option>
              {optionList(f.options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ))}
          <button className={btnGhost}>🔍 ត្រង</button>
          {(sp.q || res.filters?.some((f) => sp[f.name])) && <Link href={`/r/${key}`} className={btnGhost}>សម្អាត</Link>}
          {!all && pages > 1 && <Link href={qs({ all: 1 })} className={btnGhost}>បង្ហាញទាំងអស់ ({n})</Link>}
        </form>

        <div className="overflow-x-auto" id="list-area">
          <ReportHeader title={res.title} sub={`សរុប ${n}`} />
          <table className="w-full">
            <thead className="border-b border-white/10">
              <tr>
                <th className={th}>#</th>
                {res.columns.map((c) => <th key={c.key} className={th}>{c.label}</th>)}
                <th className={`${th} no-export text-right print:hidden`}>សកម្មភាព</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((r: any, i: number) => (
                <tr key={r.id} className="hover:bg-white/[0.03]">
                  <td className={`${td} text-slate-500`}>{(page - 1) * PAGE + i + 1}</td>
                  {res.columns.map((c) => {
                    const v = r[c.key];
                    let content: React.ReactNode = v ?? "-";
                    if (c.fmt === "badge" && typeof v === "boolean") content = <Badge value={String(v)} options={c.options!} />;
                    else if (c.fmt === "money") content = money(v);
                    else if (c.fmt === "date") content = date(v);
                    else if (c.fmt === "datetime") content = v ? new Date(v).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh", dateStyle: "medium", timeStyle: "short" }) : "-";
                    else if (c.fmt === "badge") content = <Badge value={v} options={c.options!} />;
                    else if (typeof v === "boolean") content = v ? "✓" : "✗";
                    else if (typeof v === "string" && v.length > 60) content = v.slice(0, 60) + "…";
                    if (c.link && res.detail) content = <Link href={res.detail + r.id} className="text-sky-300 hover:underline">{content}</Link>;
                    return <td key={c.key} className={td}>{content}</td>;
                  })}
                  <td className={`${td} no-export whitespace-nowrap text-right print:hidden`}>
                    <div className="flex justify-end gap-1">
                      {res.detail && <Link href={res.detail + r.id} className="rounded px-2 py-1 text-xs text-sky-300 hover:bg-white/5">មើល</Link>}
                      {key === "leads" && r.status !== "ENROLLED" && (
                        <form action={convertLead.bind(null, r.id)}>
                          <button className="rounded px-2 py-1 text-xs text-emerald-300 hover:bg-white/5">ចុះឈ្មោះ</button>
                        </form>
                      )}
                      <Link href={qs({ edit: r.id, page })} className="rounded px-2 py-1 text-xs text-amber-300 hover:bg-white/5">កែ</Link>
                      {canDelete && (
                        <form action={deleteRecord.bind(null, key, r.id, undefined)}>
                          <ConfirmButton className="rounded px-2 py-1 text-xs text-rose-300 hover:bg-white/5">លុប</ConfirmButton>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr><td colSpan={res.columns.length + 2} className="py-10 text-center text-sm text-slate-500">មិនមានទិន្នន័យ</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="mt-3 flex items-center justify-between text-sm text-slate-400">
            <span>ទំព័រ {page} នៃ {pages}</span>
            <div className="flex gap-2">
              {page > 1 && <Link href={qs({ page: page - 1 })} className={btnGhost}>មុន</Link>}
              {page < pages && <Link href={qs({ page: page + 1 })} className={btnGhost}>បន្ទាប់</Link>}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function FieldInput({ f, value, options }: { f: Field; value: any; options?: { id: number; label: string }[] }) {
  const raw = value ?? (typeof f.default === "function" ? f.default() : f.default) ?? "";
  const def = typeof raw === "boolean" ? String(raw) : raw;
  const wrap = f.half ? "" : "md:col-span-2";
  let control: React.ReactNode;
  if (f.type === "textarea") control = <textarea name={f.name} defaultValue={def} rows={3} className={input} />;
  else if (f.type === "select" && f.ref)
    control = (
      <select name={f.name} defaultValue={def} required={f.required} className={input}>
        <option value="">— ជ្រើសរើស —</option>
        {options?.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    );
  else if (f.type === "select")
    control = (
      <select name={f.name} defaultValue={def} className={input}>
        {optionList(f.options!).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    );
  else
    control = (
      <input name={f.name} type={f.type} defaultValue={f.type === "password" ? "" : def} required={f.required}
        step={f.type === "number" ? "any" : undefined} className={input} autoComplete={f.type === "password" ? "new-password" : undefined} />
    );
  return (
    <label className={`block ${wrap}`}>
      <span className="mb-1 block text-xs text-slate-400">{f.label}{f.required && <span className="text-rose-400"> *</span>}</span>
      {control}
    </label>
  );
}
