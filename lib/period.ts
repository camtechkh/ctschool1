import { todayISO } from "./format";

export type Period = { from: string; to: string; key: string };
const ok = (s?: string) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
const shift = (iso: string, days: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// ?p=today|week|2week|month  or ?from=&to=
export function getPeriod(sp: Record<string, string | undefined>, def = "month"): Period {
  const t = todayISO();
  if (ok(sp.from) || ok(sp.to)) return { from: ok(sp.from) ? sp.from! : "2000-01-01", to: ok(sp.to) ? sp.to! : t, key: "range" };
  const key = sp.p || def;
  if (key === "today") return { from: t, to: t, key };
  if (key === "week") {
    const dow = (new Date(t + "T00:00:00Z").getUTCDay() + 6) % 7; // Monday = 0
    return { from: shift(t, -dow), to: t, key };
  }
  if (key === "2week") return { from: shift(t, -13), to: t, key };
  if (key === "all") return { from: "2000-01-01", to: t, key };
  return { from: t.slice(0, 8) + "01", to: t, key: "month" };
}

export const PERIODS: [string, string][] = [
  ["today", "ថ្ងៃនេះ"], ["week", "សប្តាហ៍នេះ"], ["2week", "2 សប្តាហ៍"], ["month", "ខែនេះ"],
];
