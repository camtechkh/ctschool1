import { sql } from "./db";
import type { Session } from "./auth";

/** Record what a user did (never throws). */
export async function logActivity(s: Session | null, action: string, detail = "") {
  try {
    await sql("INSERT INTO activity_logs (user_id, user_name, action, detail) VALUES ($1,$2,$3,$4)", [s?.id ?? null, s?.name ?? "", action, detail.slice(0, 500)]);
  } catch {}
}
