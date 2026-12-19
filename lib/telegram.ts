import { one, sql } from "./db";

export async function telegramConfig() {
  const s = await one<any>("SELECT telegram_bot_token, telegram_bot_username, school_name FROM settings WHERE id=1");
  return { token: (s?.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN || "").trim(), username: s?.telegram_bot_username || "", school: s?.school_name || "" };
}

export async function tgApi(token: string, method: string, body: Record<string, unknown>) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const j = await r.json().catch(() => ({ ok: false, description: `HTTP ${r.status}` }));
  return j as { ok: boolean; description?: string; result?: any };
}

/** Send one message and log it. Returns null on success, or an error message. */
export async function sendTelegram(chatId: string, text: string, opts: { studentId?: number | null; kind?: string } = {}) {
  const { token } = await telegramConfig();
  let err: string | null = null;
  if (!token) err = "មិនទាន់កំណត់ Telegram Bot Token (ការកំណត់)";
  else if (!chatId) err = "មិនទាន់ភ្ជាប់ Telegram";
  else {
    try {
      const r = await tgApi(token, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true });
      if (!r.ok) err = r.description || "Telegram error";
    } catch (e) {
      err = (e as Error).message;
    }
  }
  await sql("INSERT INTO telegram_logs (student_id, chat_id, kind, message, ok, error) VALUES ($1,$2,$3,$4,$5,$6)", [
    opts.studentId ?? null, chatId || "", opts.kind || "CUSTOM", text, !err, err || "",
  ]);
  return err;
}

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
