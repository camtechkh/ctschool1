"use client";
import { useState } from "react";

// Picks an image, shrinks it in the browser and puts it in a hidden input as a data URL
export default function PhotoInput({ name = "photo", initial = "", size = 360, label = "រូបថត", round = true }: {
  name?: string; initial?: string; size?: number; label?: string; round?: boolean;
}) {
  const [src, setSrc] = useState(initial);
  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, size / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      setSrc(c.toDataURL(f.type === "image/png" ? "image/png" : "image/jpeg", 0.85));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  }
  return (
    <div className="flex items-center gap-3">
      <div className={`grid h-20 w-20 shrink-0 place-items-center overflow-hidden border border-white/10 bg-[#0d1117] ${round ? "rounded-full" : "rounded-lg"}`}>
        {src ? <img src={src} alt="" className={`h-full w-full ${round ? "object-cover" : "object-contain"}`} /> : <span className="text-2xl">📷</span>}
      </div>
      <div className="space-y-1">
        <label className="inline-block cursor-pointer rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-200 hover:bg-white/5">
          {label}<input type="file" accept="image/*" className="hidden" onChange={pick} />
        </label>
        {src && <button type="button" className="block text-xs text-rose-300" onClick={() => setSrc("")}>លុបរូប</button>}
      </div>
      <input type="hidden" name={name} value={src} />
    </div>
  );
}
