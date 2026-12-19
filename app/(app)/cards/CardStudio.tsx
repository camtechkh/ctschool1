"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { issueCertificates } from "@/lib/actions2";

type Student = { id: number; code: string; name_kh: string; name_en: string; gender: string; dob: string | null; phone: string; photo: string; classIds: number[] };
type Kind = "IDCARD" | "APPRECIATION" | "COMPLETION";
const KH_DIGITS = "០១២៣៤៥៦៧៨៩";
const kh = (n: string | number) => String(n).replace(/\d/g, (d) => KH_DIGITS[Number(d)]);
const KH_MONTHS = ["មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា", "កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const khDate = (iso: string) => { const [y, m, d] = iso.split("-"); return `ថ្ងៃទី${kh(Number(d))} ខែ${KH_MONTHS[Number(m) - 1]} ឆ្នាំ${kh(y)}`; };
const enDate = (iso: string) => { const [y, m, d] = iso.split("-"); return `${EN_MONTHS[Number(m) - 1]} ${Number(d)}, ${y}`; };
const gradeOf = (p: number) => (p >= 90 ? "A" : p >= 80 ? "B" : p >= 70 ? "C" : p >= 60 ? "D" : p >= 50 ? "E" : "F");

const THEMES = {
  blue: { name: "ខៀវ", main: "#1f5fae", dark: "#123a6b", accent: "#f2b705", soft: "#eaf2fb" },
  gold: { name: "មាស", main: "#a77b1d", dark: "#1c2a43", accent: "#d4af37", soft: "#fbf6e7" },
  green: { name: "បៃតង", main: "#16815a", dark: "#0d4b35", accent: "#9bd84a", soft: "#e9f7f0" },
  red: { name: "ក្រហម", main: "#b3261e", dark: "#5c1410", accent: "#f2c14e", soft: "#fdeceb" },
} as const;
type ThemeKey = keyof typeof THEMES;

const DEFAULTS: Record<Kind, { title: string; titleEn: string; text: string }> = {
  IDCARD: { title: "កាតសម្គាល់ខ្លួនសិស្ស", titleEn: "STUDENT ID CARD", text: "កាតនេះប្រើសម្រាប់ចូលរៀន និងខ្ចីសៀវភៅ។ បើរើសបាន សូមប្រគល់ជូនសាលាវិញ។" },
  APPRECIATION: { title: "បណ្ណសរសើរ", titleEn: "CERTIFICATE OF APPRECIATION", text: "ដោយបានខិតខំប្រឹងប្រែងសិក្សា មានវិន័យល្អ និងទទួលបានលទ្ធផលល្អប្រសើរ ក្នុងថ្នាក់ {class}" },
  COMPLETION: { title: "វិញ្ញាបនបត្រ", titleEn: "CERTIFICATE OF COMPLETION", text: "បានបញ្ចប់ការសិក្សាវគ្គ «{course}» ដោយទទួលបាននិទ្ទេស {grade}" },
};

export default function CardStudio({ school, classes, students, grades, initialClass, initialStudent }: {
  school: any; classes: { id: number; name: string; course: string }[]; students: Student[];
  grades: { student_id: number; class_id: number; pct: number }[]; initialClass: number; initialStudent: number;
}) {
  const [kind, setKind] = useState<Kind>("IDCARD");
  const [style, setStyle] = useState<"landscape" | "portrait" | "classic" | "modern" | "elegant">("landscape");
  const [theme, setTheme] = useState<ThemeKey>("blue");
  const [classId, setClassId] = useState(initialClass || (initialStudent ? students.find((s) => s.id === initialStudent)?.classIds[0] || 0 : 0));
  const [selected, setSelected] = useState<number[]>(initialStudent ? [initialStudent] : []);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState(DEFAULTS.IDCARD.title);
  const [titleEn, setTitleEn] = useState(DEFAULTS.IDCARD.titleEn);
  const [text, setText] = useState(DEFAULTS.IDCARD.text);
  const [course, setCourse] = useState("");
  const [gradeFixed, setGradeFixed] = useState("");
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const [issueDate, setIssueDate] = useState(today);
  const [validUntil, setValidUntil] = useState(`${Number(today.slice(0, 4)) + 1}${today.slice(4)}`);
  const [signer, setSigner] = useState(school?.signer_name || "");
  const [signerTitle, setSignerTitle] = useState(school?.signer_title || "នាយកសាលា");
  const [back, setBack] = useState(true);
  const [zoom, setZoom] = useState(0.6);
  const [numbers, setNumbers] = useState<Record<number, string>>({});
  const [qrs, setQrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const sheetRef = useRef<HTMLDivElement>(null);

  const cls = classes.find((c) => c.id === classId);
  useEffect(() => { if (cls && !course) setCourse(cls.course); }, [cls]); // eslint-disable-line
  const list = useMemo(() => students.filter((s) => (!classId || s.classIds.includes(classId)) &&
    (!search || `${s.code} ${s.name_kh} ${s.name_en}`.toLowerCase().includes(search.toLowerCase()))), [students, classId, search]);
  const chosen = students.filter((s) => selected.includes(s.id));

  function switchKind(k: Kind) {
    setKind(k);
    setTitle(DEFAULTS[k].title); setTitleEn(DEFAULTS[k].titleEn); setText(DEFAULTS[k].text);
    setStyle(k === "IDCARD" ? "landscape" : "classic");
    setTheme(k === "COMPLETION" ? "gold" : k === "APPRECIATION" ? "red" : "blue");
    setZoom(k === "IDCARD" ? 0.9 : 0.5);
    setNumbers({});
  }
  useEffect(() => {
    if (kind !== "IDCARD") return;
    chosen.forEach((s) => {
      if (!qrs[s.code]) QRCode.toDataURL(s.code, { margin: 0, width: 200 }).then((u) => setQrs((q) => ({ ...q, [s.code]: u })));
    });
  }, [kind, selected]); // eslint-disable-line

  const gradeFor = (s: Student) => {
    if (gradeFixed) return gradeFixed;
    const g = grades.find((x) => x.student_id === s.id && (!classId || x.class_id === classId));
    return g?.pct != null ? gradeOf(Number(g.pct)) : "—";
  };
  const fill = (s: Student) => text.replaceAll("{course}", course || cls?.course || "").replaceAll("{grade}", gradeFor(s)).replaceAll("{class}", cls?.name || "").replaceAll("{name}", s.name_kh);
  const T = THEMES[theme];

  // ---------- export ----------
  async function capture(el: HTMLElement, ratio: number, jpeg = false) {
    const { toPng, toJpeg } = await import("html-to-image");
    const opts = { pixelRatio: ratio, cacheBust: true, style: { zoom: "1" } as any };
    return jpeg ? toJpeg(el, { ...opts, quality: 0.9, backgroundColor: "#ffffff" }) : toPng(el, opts);
  }
  async function downloadImages() {
    const items = Array.from(sheetRef.current?.querySelectorAll<HTMLElement>("[data-item]") || []);
    if (!items.length) return alert("សូមជ្រើសសិស្ស");
    setBusy("img");
    try {
      for (const el of items) {
        const url = await capture(el, kind === "IDCARD" ? 4 : 2);
        const a = document.createElement("a");
        a.href = url; a.download = `${el.dataset.item}.png`; a.click();
        await new Promise((r) => setTimeout(r, 300));
      }
    } finally { setBusy(""); }
  }
  async function downloadPdf() {
    const items = Array.from(sheetRef.current?.querySelectorAll<HTMLElement>("[data-item]") || []);
    if (!items.length) return alert("សូមជ្រើសសិស្ស");
    setBusy("pdf");
    try {
      const { jsPDF } = await import("jspdf");
      if (kind === "IDCARD") {
        const portrait = style === "portrait";
        const w = portrait ? 54 : 85.6, h = portrait ? 85.6 : 54;
        const doc = new jsPDF({ unit: "mm", format: "a4" });
        const cols = portrait ? 3 : 2, rows = portrait ? 3 : 5;
        const gx = (210 - cols * w) / (cols + 1), gy = (297 - rows * h) / (rows + 1);
        let i = 0;
        for (const el of items) {
          const slot = i % (cols * rows);
          if (i && slot === 0) doc.addPage();
          const x = gx + (slot % cols) * (w + gx), y = gy + Math.floor(slot / cols) * (h + gy);
          doc.addImage(await capture(el, 3, true), "JPEG", x, y, w, h);
          i++;
        }
        doc.save(`ID_Cards_${today}.pdf`);
      } else {
        const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
        let i = 0;
        for (const el of items) {
          if (i++) doc.addPage();
          doc.addImage(await capture(el, 2, true), "JPEG", 0, 0, 297, 210);
        }
        doc.save(`${kind === "COMPLETION" ? "Certificates" : "Appreciation"}_${today}.pdf`);
      }
    } finally { setBusy(""); }
  }
  async function issue() {
    if (!chosen.length) return alert("សូមជ្រើសសិស្ស");
    setBusy("issue");
    const r = await issueCertificates(kind, chosen.map((s) => s.id), course || cls?.course || "", kind === "APPRECIATION" ? fill(chosen[0]) : title, gradeFixed);
    setBusy("");
    if ("numbers" in r && r.numbers) { setNumbers(r.numbers); alert(`បានចេញលេខ ${Object.keys(r.numbers).length} រួចរាល់`); }
    else alert((r as any).error);
  }

  const panel = "rounded-xl border border-white/10 bg-[#161b22] p-3";
  const inp = "w-full rounded-lg border border-white/10 bg-[#0d1117] px-2.5 py-1.5 text-sm text-slate-100 outline-none focus:border-brand-400";
  const tab = (on: boolean) => `flex-1 rounded-lg px-2 py-2 text-xs ${on ? "bg-white text-slate-900" : "text-slate-300 hover:bg-white/5"}`;
  const isCard = kind === "IDCARD";

  return (
    <div className="grid gap-4 xl:grid-cols-[340px_1fr]">
      <style>{`@media print { @page { size: A4 ${isCard ? "portrait" : "landscape"}; margin: ${isCard ? "8mm" : "0"}; } .studio-zoom { zoom: 1 !important; } .studio-sheet { gap: ${isCard ? "4mm" : "0"} !important; background: none !important; padding: 0 !important; } .cert-page { break-after: page; } }`}</style>
      <div className="space-y-3 print:hidden">
        <div className={`${panel} flex gap-1`}>
          <button className={tab(kind === "IDCARD")} onClick={() => switchKind("IDCARD")}>🪪 កាតសិស្ស</button>
          <button className={tab(kind === "APPRECIATION")} onClick={() => switchKind("APPRECIATION")}>🏅 បណ្ណសរសើរ</button>
          <button className={tab(kind === "COMPLETION")} onClick={() => switchKind("COMPLETION")}>🎓 វិញ្ញាបនបត្រ</button>
        </div>
        <div className={panel}>
          <div className="mb-2 text-xs text-slate-400">គំរូ</div>
          <div className="mb-2 flex gap-1">
            {(isCard ? [["landscape", "ផ្តេក"], ["portrait", "បញ្ឈរ"]] : [["classic", "បុរាណ"], ["modern", "ទំនើប"], ["elegant", "ប្រណីត"]]).map(([k, l]) => (
              <button key={k} className={tab(style === k)} onClick={() => setStyle(k as any)}>{l}</button>
            ))}
          </div>
          <div className="flex gap-2">
            {(Object.keys(THEMES) as ThemeKey[]).map((k) => (
              <button key={k} title={THEMES[k].name} onClick={() => setTheme(k)} className={`h-8 flex-1 rounded-lg ring-2 ${theme === k ? "ring-white" : "ring-transparent"}`} style={{ background: `linear-gradient(135deg, ${THEMES[k].main}, ${THEMES[k].dark})` }} />
            ))}
          </div>
        </div>
        <div className={panel}>
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400"><span>អ្នកទទួល ({selected.length})</span>
            <span className="space-x-2"><button className="text-sky-300" onClick={() => setSelected([...new Set([...selected, ...list.map((s) => s.id)])])}>ជ្រើសទាំងអស់</button><button className="text-rose-300" onClick={() => setSelected([])}>សម្អាត</button></span></div>
          <select value={classId} onChange={(e) => { setClassId(Number(e.target.value)); setCourse(""); }} className={`${inp} mb-2`}>
            <option value={0}>— គ្រប់ថ្នាក់ —</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ស្វែងរក..." className={`${inp} mb-2`} />
          <div className="max-h-52 space-y-0.5 overflow-y-auto">
            {list.map((s) => (
              <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm text-slate-200 hover:bg-white/5">
                <input type="checkbox" checked={selected.includes(s.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, s.id] : selected.filter((x) => x !== s.id))} />
                <span className="truncate">{s.name_kh}</span><span className="ml-auto text-[10px] text-slate-500">{s.code}{!s.photo && isCard ? " · គ្មានរូប" : ""}</span>
              </label>
            ))}
          </div>
        </div>
        <div className={`${panel} space-y-2`}>
          <div className="text-xs text-slate-400">ខ្លឹមសារ</div>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inp} placeholder="ចំណងជើង (ខ្មែរ)" />
          <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className={inp} placeholder="Title (English)" />
          {!isCard && <input value={course} onChange={(e) => setCourse(e.target.value)} className={inp} placeholder="វគ្គសិក្សា {course}" />}
          {kind === "COMPLETION" && <input value={gradeFixed} onChange={(e) => setGradeFixed(e.target.value)} className={inp} placeholder="និទ្ទេស {grade} (ទុកទទេ = យកពីពិន្ទុប្រឡង)" />}
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className={inp} />
          <p className="text-[10px] text-slate-500">ពាក្យជំនួស: {"{name} {course} {grade} {class}"}</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-slate-400">ថ្ងៃចេញ<input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={inp} /></label>
            {isCard ? <label className="text-[11px] text-slate-400">សុពលភាពដល់<input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={inp} /></label> : <span />}
            <input value={signerTitle} onChange={(e) => setSignerTitle(e.target.value)} className={inp} placeholder="តួនាទីអ្នកចុះហត្ថលេខា" />
            <input value={signer} onChange={(e) => setSigner(e.target.value)} className={inp} placeholder="ឈ្មោះអ្នកចុះហត្ថលេខា" />
          </div>
          {isCard && <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={back} onChange={(e) => setBack(e.target.checked)} /> បោះពុម្ពផ្នែកខាងក្រោយ (QR)</label>}
        </div>
      </div>

      <div className="min-w-0 space-y-3">
        <div className={`${panel} flex flex-wrap items-center gap-2 print:hidden`}>
          <button className="rounded border border-white/10 px-2 py-1 text-sm" onClick={() => setZoom((z) => Math.max(0.2, +(z - 0.1).toFixed(1)))}>−</button>
          <span className="w-12 text-center text-sm text-slate-300">{Math.round(zoom * 100)}%</span>
          <button className="rounded border border-white/10 px-2 py-1 text-sm" onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(1)))}>＋</button>
          <span className="ml-2 text-xs text-slate-500">{chosen.length} {isCard ? "កាត" : "សន្លឹក"}</span>
          <div className="ml-auto flex flex-wrap gap-2">
            <button onClick={issue} disabled={!!busy} className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-amber-300 disabled:opacity-50">{busy === "issue" ? "…" : "📋"} ចេញលេខ & រក្សាទុក</button>
            <button onClick={() => window.print()} className="rounded-lg border border-white/10 px-3 py-1.5 text-sm">🖨️ Print</button>
            <button onClick={downloadPdf} disabled={!!busy} className="rounded-lg border border-white/10 px-3 py-1.5 text-sm disabled:opacity-50">{busy === "pdf" ? "…" : "📕"} PDF</button>
            <button onClick={downloadImages} disabled={!!busy} className="rounded-lg bg-brand-500 px-3 py-1.5 text-sm text-white disabled:opacity-50">{busy === "img" ? "…" : "🖼️"} រូបភាព</button>
          </div>
        </div>
        <div className="overflow-auto rounded-xl bg-slate-200/10 p-4 print:overflow-visible print:bg-transparent print:p-0">
          {!chosen.length && <p className="py-16 text-center text-sm text-slate-400 print:hidden">ជ្រើសសិស្សនៅខាងឆ្វេង ដើម្បីមើលគំរូ</p>}
          <div ref={sheetRef} className="studio-zoom studio-sheet flex flex-wrap gap-4" style={{ zoom }}>
            {chosen.map((s) => isCard ? (
              <div key={s.id} className="flex flex-wrap gap-4">
                <IdFront s={s} T={T} school={school} title={title} titleEn={titleEn} portrait={style === "portrait"} cls={cls?.name || ""} valid={validUntil} />
                {back && <IdBack s={s} T={T} school={school} text={text} portrait={style === "portrait"} qr={qrs[s.code]} signer={signer} signerTitle={signerTitle} />}
              </div>
            ) : (
              <Certificate key={s.id} s={s} T={T} school={school} kind={kind} variant={style as any} title={title} titleEn={titleEn}
                body={fill(s)} bodyEn={kind === "COMPLETION" ? `has successfully completed the course "${course || cls?.course || ""}" with grade ${gradeFor(s)}` : "in recognition of outstanding effort, good discipline and excellent achievement"}
                dateKh={khDate(issueDate)} dateEn={enDate(issueDate)} signer={signer} signerTitle={signerTitle} number={numbers[s.id]} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const font = { fontFamily: "'Kantumruy Pro', 'Noto Sans Khmer', sans-serif" };

function Photo({ s, size, T, round = false }: { s: Student; size: string; T: any; round?: boolean }) {
  return s.photo
    ? <img src={s.photo} alt="" style={{ width: size, height: `calc(${size} * 1.25)`, objectFit: "cover", borderRadius: round ? "50%" : "1.5mm", border: `0.6mm solid ${T.main}` }} />
    : <div style={{ width: size, height: `calc(${size} * 1.25)`, borderRadius: "1.5mm", border: `0.6mm dashed ${T.main}`, display: "grid", placeItems: "center", color: T.main, fontSize: "2.4mm", background: T.soft }}>រូបថត</div>;
}

function IdFront({ s, T, school, title, titleEn, portrait, cls, valid }: any) {
  const w = portrait ? "54mm" : "85.6mm", h = portrait ? "85.6mm" : "54mm";
  return (
    <div data-item={`${s.code}_front`} style={{ ...font, width: w, height: h, borderRadius: "3mm", overflow: "hidden", background: "#fff", color: "#111", position: "relative", boxShadow: "0 1px 4px rgba(0,0,0,.3)", flexShrink: 0 }}>
      <div style={{ background: `linear-gradient(120deg, ${T.main}, ${T.dark})`, color: "#fff", padding: "2mm 3mm", display: "flex", alignItems: "center", gap: "2mm", height: portrait ? "16mm" : "12mm" }}>
        {school?.logo ? <img src={school.logo} alt="" style={{ width: "8mm", height: "8mm", objectFit: "contain", background: "#fff", borderRadius: "50%", padding: "0.5mm" }} /> : <div style={{ width: "8mm", height: "8mm", borderRadius: "50%", background: "#fff", color: T.main, display: "grid", placeItems: "center", fontSize: "4mm" }}>🏫</div>}
        <div style={{ lineHeight: 1.2, minWidth: 0 }}>
          <div style={{ fontSize: "3mm", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{school?.school_name}</div>
          <div style={{ fontSize: "2mm", opacity: 0.9, whiteSpace: "nowrap" }}>{school?.school_name_en}</div>
        </div>
      </div>
      <div style={{ textAlign: "center", fontSize: "2.3mm", fontWeight: 700, color: T.main, padding: "1mm 0 0", letterSpacing: "0.2mm" }}>{title} · {titleEn}</div>
      {portrait ? (
        <div style={{ textAlign: "center", padding: "1.5mm 3mm" }}>
          <div style={{ display: "flex", justifyContent: "center" }}><Photo s={s} size="20mm" T={T} /></div>
          <div style={{ fontSize: "3.6mm", fontWeight: 700, marginTop: "1.5mm" }}>{s.name_kh}</div>
          <div style={{ fontSize: "2.5mm", color: "#444" }}>{s.name_en}</div>
          <div style={{ fontSize: "2.3mm", marginTop: "1mm", color: "#333" }}>អត្តលេខ: <b>{s.code}</b></div>
          <div style={{ fontSize: "2.1mm", color: "#333" }}>{cls}</div>
          <div style={{ fontSize: "2mm", color: "#666" }}>សុពលភាព: {valid}</div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: "3mm", padding: "1.5mm 3mm" }}>
          <Photo s={s} size="20mm" T={T} />
          <div style={{ fontSize: "2.4mm", lineHeight: 1.55, minWidth: 0 }}>
            <div style={{ fontSize: "3.6mm", fontWeight: 700, lineHeight: 1.3 }}>{s.name_kh}</div>
            <div style={{ fontSize: "2.5mm", color: "#444" }}>{s.name_en}</div>
            <div>អត្តលេខ: <b>{s.code}</b></div>
            <div>ភេទ: {s.gender === "F" ? "ស្រី" : "ប្រុស"} {s.dob ? `· កើត ${s.dob}` : ""}</div>
            <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "52mm" }}>ថ្នាក់: {cls || "-"}</div>
            <div style={{ color: "#666" }}>សុពលភាព: {valid}</div>
          </div>
        </div>
      )}
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "2.5mm", background: `linear-gradient(90deg, ${T.main}, ${T.accent})` }} />
    </div>
  );
}

function IdBack({ s, T, school, text, portrait, qr, signer, signerTitle }: any) {
  const w = portrait ? "54mm" : "85.6mm", h = portrait ? "85.6mm" : "54mm";
  return (
    <div data-item={`${s.code}_back`} style={{ ...font, width: w, height: h, borderRadius: "3mm", overflow: "hidden", background: T.soft, color: "#111", position: "relative", boxShadow: "0 1px 4px rgba(0,0,0,.3)", flexShrink: 0, padding: "3mm", display: "flex", flexDirection: portrait ? "column" : "row", gap: "3mm", alignItems: "center" }}>
      <div style={{ textAlign: "center" }}>
        {qr ? <img src={qr} alt="" style={{ width: "20mm", height: "20mm", background: "#fff", padding: "1mm", borderRadius: "1mm" }} /> : <div style={{ width: "20mm", height: "20mm", background: "#fff" }} />}
        <div style={{ fontSize: "2.2mm", fontWeight: 700, marginTop: "0.8mm" }}>{s.code}</div>
      </div>
      <div style={{ fontSize: "2.2mm", lineHeight: 1.5, flex: 1, textAlign: portrait ? "center" : "left" }}>
        <div style={{ color: T.main, fontWeight: 700, fontSize: "2.6mm" }}>{school?.school_name}</div>
        <div>{text}</div>
        <div style={{ marginTop: "1mm", color: "#444" }}>📍 {school?.address}</div>
        <div style={{ color: "#444" }}>📞 {school?.phone}</div>
        <div style={{ marginTop: "1.5mm", textAlign: "right", fontSize: "2mm" }}>{signerTitle}<div style={{ fontWeight: 700, marginTop: "3mm" }}>{signer}</div></div>
      </div>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "2mm", background: `linear-gradient(90deg, ${T.main}, ${T.accent})` }} />
    </div>
  );
}

function Certificate({ s, T, school, kind, variant, title, titleEn, body, bodyEn, dateKh, dateEn, signer, signerTitle, number }: any) {
  const frame: React.CSSProperties =
    variant === "modern" ? { background: "#fff" } :
      variant === "elegant" ? { background: `radial-gradient(circle at 50% 40%, #fff 0%, ${T.soft} 100%)` } :
        { background: T.soft };
  return (
    <div data-item={`${s.code}_${kind}`} className="cert-page" style={{ ...font, width: "297mm", height: "210mm", position: "relative", overflow: "hidden", color: "#1b1b1b", boxShadow: "0 2px 8px rgba(0,0,0,.35)", flexShrink: 0, ...frame }}>
      {variant === "classic" && (<>
        <div style={{ position: "absolute", inset: "7mm", border: `2.2mm solid ${T.main}` }} />
        <div style={{ position: "absolute", inset: "11mm", border: `0.6mm solid ${T.accent}` }} />
        {[["7mm", "7mm"], ["7mm", "auto"], ["auto", "7mm"], ["auto", "auto"]].map(([t, l], i) => (
          <div key={i} style={{ position: "absolute", top: t === "auto" ? undefined : t, bottom: t === "auto" ? "7mm" : undefined, left: l === "auto" ? undefined : l, right: l === "auto" ? "7mm" : undefined, width: "16mm", height: "16mm", background: T.accent, clipPath: "polygon(0 0, 100% 0, 0 100%)", transform: `rotate(${[0, 90, 270, 180][i]}deg)` }} />
        ))}
      </>)}
      {variant === "modern" && (<>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "38mm", background: `linear-gradient(180deg, ${T.main}, ${T.dark})` }} />
        <div style={{ position: "absolute", left: "38mm", top: 0, bottom: 0, width: "3mm", background: T.accent }} />
        <div style={{ position: "absolute", right: "-30mm", top: "-30mm", width: "90mm", height: "90mm", borderRadius: "50%", background: T.soft }} />
        <div style={{ position: "absolute", left: "8mm", top: "70mm", width: "22mm", height: "22mm", borderRadius: "50%", background: T.accent, display: "grid", placeItems: "center", fontSize: "11mm", boxShadow: "0 0 0 2mm rgba(255,255,255,.4)" }}>{kind === "COMPLETION" ? "🎓" : "🏅"}</div>
      </>)}
      {variant === "elegant" && (<>
        <div style={{ position: "absolute", inset: "9mm", border: `0.8mm solid ${T.main}`, borderRadius: "6mm" }} />
        <div style={{ position: "absolute", inset: "12mm", border: `0.3mm dashed ${T.main}`, borderRadius: "4mm" }} />
        <div style={{ position: "absolute", left: "50%", bottom: "14mm", transform: "translateX(-50%)", width: "26mm", height: "26mm", borderRadius: "50%", background: `radial-gradient(circle, ${T.accent}, ${T.main})`, display: "grid", placeItems: "center", color: "#fff", fontSize: "4mm", fontWeight: 700, boxShadow: "0 1mm 2mm rgba(0,0,0,.2)" }}>★</div>
      </>)}
      <div style={{ position: "absolute", inset: variant === "modern" ? "16mm 18mm 14mm 52mm" : "18mm 26mm", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        {school?.logo ? <img src={school.logo} alt="" style={{ height: "20mm", objectFit: "contain" }} /> : <div style={{ fontSize: "12mm", lineHeight: 1 }}>🏫</div>}
        <div style={{ fontSize: "6mm", fontWeight: 700, color: T.dark, marginTop: "2mm" }}>{school?.school_name}</div>
        <div style={{ fontSize: "3.2mm", letterSpacing: "0.6mm", color: "#555" }}>{(school?.school_name_en || "").toUpperCase()}</div>
        <div style={{ fontSize: "16mm", fontWeight: 700, color: T.main, lineHeight: 1.25, marginTop: "3mm" }}>{title}</div>
        <div style={{ fontSize: "4.4mm", letterSpacing: "1.2mm", color: T.accent === "#9bd84a" ? T.main : T.dark, fontWeight: 600 }}>{titleEn}</div>
        <div style={{ fontSize: "4mm", marginTop: "4mm", color: "#444" }}>សូមប្រគល់ជូន · <i>This certificate is proudly presented to</i></div>
        <div style={{ fontSize: "12mm", fontWeight: 700, color: T.accent === "#d4af37" ? "#a77b1d" : T.dark, lineHeight: 1.35, marginTop: "1mm" }}>{s.name_kh}</div>
        <div style={{ fontSize: "5mm", fontWeight: 600, letterSpacing: "0.6mm", color: "#333", borderBottom: `0.4mm solid ${T.accent}`, padding: "0 10mm 1mm" }}>{(s.name_en || "").toUpperCase()}</div>
        <div style={{ fontSize: "4.6mm", lineHeight: 1.7, marginTop: "4mm", maxWidth: "200mm" }}>{body}</div>
        <div style={{ fontSize: "3.4mm", color: "#555", fontStyle: "italic", maxWidth: "200mm" }}>{bodyEn}</div>
        <div style={{ marginTop: "auto", width: "100%", display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: "3.4mm" }}>
          <div style={{ textAlign: "left", color: "#555" }}>
            {number && <div>លេខ / No: <b>{number}</b></div>}
            <div>អត្តលេខសិស្ស: {s.code}</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div>{dateKh}</div>
            <div style={{ fontSize: "3mm", color: "#555" }}>{dateEn}</div>
            <div style={{ fontWeight: 600, marginTop: "1mm" }}>{signerTitle}</div>
            <div style={{ height: "14mm" }} />
            <div style={{ fontWeight: 700, borderTop: "0.3mm solid #555", padding: "1mm 8mm 0" }}>{signer || "\u00a0"}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
