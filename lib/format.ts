export const money = (n: number | null | undefined) =>
  "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const date = (v: string | Date | null | undefined) => {
  if (!v) return "-";
  const s = typeof v === "string" ? v : v.toISOString();
  const [y, m, d] = s.slice(0, 10).split("-");
  return `${d}-${MONTHS[+m - 1]}-${y}`;
};

export const todayISO = () => {
  // Cambodia time (UTC+7)
  const t = new Date(Date.now() + 7 * 3600 * 1000);
  return t.toISOString().slice(0, 10);
};

export const monthStartISO = () => todayISO().slice(0, 8) + "01";

export function grade(pct: number) {
  if (pct >= 90) return "A";
  if (pct >= 80) return "B";
  if (pct >= 70) return "C";
  if (pct >= 60) return "D";
  if (pct >= 50) return "E";
  return "F";
}
