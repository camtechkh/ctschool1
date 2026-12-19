"use client";
import { useState } from "react";

/**
 * Print / Excel / PDF / Image for any element on the page.
 * target: id of the element to export. Tables inside it become the Excel sheet.
 * Elements with class "no-export" are left out of Excel, PDF and image.
 */
export default function ExportBar({ target, filename, title, landscape = false, only, share = false }: {
  target: string; filename: string; title?: string; landscape?: boolean; only?: ("print" | "excel" | "pdf" | "image")[]; share?: boolean;
}) {
  const [busy, setBusy] = useState("");
  const show = (k: "print" | "excel" | "pdf" | "image") => !only || only.includes(k);
  const el = () => document.getElementById(target) as HTMLElement;
  const stamp = new Date().toISOString().slice(0, 10);

  async function snapshot(): Promise<HTMLCanvasElement> {
    const { toCanvas } = await import("html-to-image");
    const node = el();
    node.classList.add("exporting");
    try {
      return await toCanvas(node, {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        filter: (n) => !(n instanceof HTMLElement && n.classList.contains("no-export")),
      });
    } finally {
      node.classList.remove("exporting");
    }
  }

  async function run(kind: string, fn: () => Promise<void>) {
    setBusy(kind);
    try { await fn(); } catch (e) { alert("មិនអាចនាំចេញបាន: " + (e as Error).message); } finally { setBusy(""); }
  }

  const image = () => run("image", async () => {
    const c = await snapshot();
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `${filename}_${stamp}.png`;
    a.click();
  });

  // Share the image (Telegram, Messenger... on phones). Desktop without file-share: copy image, else download.
  const doShare = () => run("share", async () => {
    const c = await snapshot();
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), "image/png"));
    const file = new File([blob], `${filename}_${stamp}.png`, { type: "image/png" });
    const nav = navigator as any;
    if (nav.canShare && nav.canShare({ files: [file] })) {
      try { await nav.share({ files: [file], title: title || filename }); } catch (e) { if ((e as Error).name !== "AbortError") throw e; }
      return;
    }
    if (navigator.clipboard && (window as any).ClipboardItem) {
      try {
        await navigator.clipboard.write([new (window as any).ClipboardItem({ "image/png": blob })]);
        alert("បានចម្លងរូបភាព ✓ — បិទភ្ជាប់ (Ctrl+V) ក្នុង Telegram / Messenger បាន");
        return;
      } catch {}
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
  });

  const pdf = () => run("pdf", async () => {
    const c = await snapshot();
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth() - 16, ph = doc.internal.pageSize.getHeight() - 16;
    const pxPerMm = c.width / pw;
    const sliceH = Math.floor(ph * pxPerMm);
    for (let y = 0, page = 0; y < c.height; y += sliceH, page++) {
      const part = document.createElement("canvas");
      part.width = c.width;
      part.height = Math.min(sliceH, c.height - y);
      part.getContext("2d")!.drawImage(c, 0, y, c.width, part.height, 0, 0, c.width, part.height);
      if (page) doc.addPage();
      doc.addImage(part.toDataURL("image/jpeg", 0.92), "JPEG", 8, 8, pw, part.height / pxPerMm);
    }
    doc.save(`${filename}_${stamp}.pdf`);
  });

  const excel = () => run("excel", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const tables = Array.from(el().querySelectorAll("table"));
    if (!tables.length) throw new Error("គ្មានតារាង");
    tables.forEach((table, ti) => {
      const ws = wb.addWorksheet(tables.length > 1 ? `Sheet${ti + 1}` : "Report");
      let r = 1;
      if (title) {
        ws.getCell(r, 1).value = title;
        ws.getCell(r, 1).font = { bold: true, size: 14 };
        r += 2;
      }
      const rows = Array.from(table.querySelectorAll("tr")).filter((tr) => !tr.classList.contains("no-export"));
      const widths: number[] = [];
      for (const tr of rows) {
        let c = 1;
        const isHead = tr.parentElement?.tagName === "THEAD";
        for (const cell of Array.from(tr.children) as HTMLElement[]) {
          if (cell.classList.contains("no-export")) continue;
          const txt = (cell.innerText || "").trim();
          const num = /^-?\$?-?[\d,]+(\.\d+)?%?$/.test(txt) && /\d/.test(txt) ? Number(txt.replace(/[$,%]/g, "")) : null;
          const target = ws.getCell(r, c);
          target.value = num !== null && !/^0\d/.test(txt.replace("$", "")) ? num : txt;
          if (num !== null && txt.includes("$")) target.numFmt = '"$"#,##0.00';
          if (isHead) { target.font = { bold: true }; target.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8F0FA" } }; }
          target.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
          widths[c] = Math.max(widths[c] || 8, Math.min(50, txt.length + 2));
          const span = Number(cell.getAttribute("colspan") || 1);
          if (span > 1) ws.mergeCells(r, c, r, c + span - 1);
          c += span;
        }
        r++;
      }
      widths.forEach((w, i) => { if (w) ws.getColumn(i).width = w; });
    });
    const buf = await wb.xlsx.writeBuffer();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    a.download = `${filename}_${stamp}.xlsx`;
    a.click();
  });

  const b = "inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-200 hover:bg-white/5 disabled:opacity-50";
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      {show("print") && <button type="button" className={b} onClick={() => window.print()}>🖨️ Print</button>}
      {show("excel") && <button type="button" className={b} disabled={!!busy} onClick={excel}>{busy === "excel" ? "…" : "📗"} Excel</button>}
      {show("pdf") && <button type="button" className={b} disabled={!!busy} onClick={pdf}>{busy === "pdf" ? "…" : "📕"} PDF</button>}
      {show("image") && <button type="button" className={b} disabled={!!busy} onClick={image}>{busy === "image" ? "…" : "🖼️"} រូបភាព</button>}
      {share && <button type="button" className={b} disabled={!!busy} onClick={doShare}>{busy === "share" ? "…" : "📤"} ផ្ញើ / ចែករំលែក</button>}
    </div>
  );
}
