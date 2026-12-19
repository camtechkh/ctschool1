"use client";
import { useState } from "react";

// Captures every [data-sheet] element as PNG and downloads them together as one ZIP
export default function ZipButton({ filename }: { filename: string }) {
  const [busy, setBusy] = useState("");
  async function run() {
    const sheets = Array.from(document.querySelectorAll<HTMLElement>("[data-sheet]"));
    if (!sheets.length) return alert("មិនមានថ្នាក់");
    const { toBlob } = await import("html-to-image");
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();
    try {
      for (let i = 0; i < sheets.length; i++) {
        setBusy(`${i + 1}/${sheets.length}`);
        const el = sheets[i];
        el.classList.add("exporting");
        const blob = await toBlob(el, { pixelRatio: 2, backgroundColor: "#ffffff" });
        el.classList.remove("exporting");
        if (blob) zip.file(`${String(i + 1).padStart(2, "0")}_${el.dataset.sheet!.replace(/[^\p{L}\p{N}_-]+/gu, "_")}.png`, blob);
      }
      setBusy("zip");
      const out = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(out);
      a.download = `${filename}.zip`;
      a.click();
    } catch (e) {
      alert("មិនអាចបង្កើត ZIP: " + (e as Error).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <button type="button" onClick={run} disabled={!!busy} className="rounded-lg bg-brand-500 px-3 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60">
      {busy ? `កំពុងរៀបចំ ${busy}…` : "🗜️ ទាញយករូបភាពគ្រប់ថ្នាក់ (ZIP)"}
    </button>
  );
}
