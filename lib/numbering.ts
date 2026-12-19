import { pool } from "./db";
import { todayISO } from "./format";

type Q = { query: (t: string, p?: unknown[]) => Promise<{ rows: any[] }> };
export async function nextNumber(table: string, column: string, prefix: string, pad = 4, q: Q = pool) {
  const r = (await q.query(
    `SELECT ${column} AS v FROM ${table} WHERE ${column} LIKE $1 ORDER BY LENGTH(${column}) DESC, ${column} DESC LIMIT 1`,
    [prefix + "%"]
  )).rows[0] as { v: string } | undefined;
  const n = r ? parseInt(r.v.slice(prefix.length), 10) || 0 : 0;
  return prefix + String(n + 1).padStart(pad, "0");
}
export const ym = (iso = todayISO()) => iso.slice(0, 7).replace("-", "");
export const addMonths = (iso: string, m: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + m);
  return d.toISOString().slice(0, 10);
};

export async function receiptNo(paidAt: string, q: Q = pool) {
  return nextNumber("payments", "receipt_no", `PMT-${ym(paidAt)}-`, 4, q);
}

