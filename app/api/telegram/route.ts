import { NextResponse } from "next/server";
import { one, sql } from "@/lib/db";
import { tgApi, esc } from "@/lib/telegram";

export const dynamic = "force-dynamic";

// Telegram calls this when a parent writes to the bot.
// Parent opens  https://t.me/<bot>?start=<STUDENT_CODE>  → we save their chat id on the student.
export async function POST(req: Request) {
  const s = await one<any>("SELECT telegram_bot_token, telegram_secret, school_name FROM settings WHERE id=1");
  if (!s?.telegram_bot_token) return NextResponse.json({ ok: true });
  if (s.telegram_secret && req.headers.get("x-telegram-bot-api-secret-token") !== s.telegram_secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const update = await req.json().catch(() => null);
  const msg = update?.message;
  if (!msg?.chat?.id) return NextResponse.json({ ok: true });
  const chatId = String(msg.chat.id);
  const text: string = (msg.text || "").trim();
  const who = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ") || msg.from?.username || "";
  const reply = (t: string) => tgApi(s.telegram_bot_token, "sendMessage", { chat_id: chatId, text: t, parse_mode: "HTML" });

  const m = text.match(/^\/start\s+(\S+)/) || text.match(/^(STD-\d{4}-\d{3,})$/i);
  if (m) {
    const code = m[1].toUpperCase();
    const st = await one<any>("SELECT id, name_kh, code FROM students WHERE UPPER(code)=$1", [code]);
    if (!st) {
      await reply(`❌ រកមិនឃើញកូដសិស្ស <b>${esc(code)}</b>។ សូមពិនិត្យកូដម្តងទៀត។`);
    } else {
      await sql("UPDATE students SET telegram_chat_id=$1, telegram_name=$2 WHERE id=$3", [chatId, who, st.id]);
      await reply(`✅ <b>${esc(s.school_name)}</b>\n\nបានភ្ជាប់ដោយជោគជ័យ!\nសិស្ស: <b>${esc(st.name_kh)}</b> (${esc(st.code)})\n\nលោក/លោកស្រីនឹងទទួលបានដំណឹងអំពីវត្តមាន ការបង់ប្រាក់ និងលទ្ធផលសិក្សា តាមរយៈ Telegram នេះ។`);
    }
  } else if (text.startsWith("/start")) {
    await reply(`សួស្តី 👋 <b>${esc(s.school_name)}</b>\n\nសូមផ្ញើ <b>កូដសិស្ស</b> (ឧ. STD-2026-0001) ដើម្បីភ្ជាប់ទទួលដំណឹងពីសាលា។`);
  } else if (text.toLowerCase() === "/stop") {
    await sql("UPDATE students SET telegram_chat_id='' WHERE telegram_chat_id=$1", [chatId]);
    await reply("បានឈប់ទទួលដំណឹងរួចរាល់។");
  } else {
    await reply("សូមផ្ញើ <b>កូដសិស្ស</b> (ឧ. STD-2026-0001) ដើម្បីភ្ជាប់។ ផ្ញើ /stop ដើម្បីឈប់ទទួលដំណឹង។");
  }
  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ ok: true, info: "Telegram webhook" });
}
