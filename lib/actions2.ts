"use server";

import crypto from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql, one, pool } from "./db";
import { requireSession } from "./auth";
import { FINANCE_ROLES } from "./modules";
import { sendTelegram, telegramConfig, tgApi, esc } from "./telegram";
import { money, date, todayISO } from "./format";
import { OPTIONS } from "./options";
import { nextNumber, receiptNo, ym, addMonths } from "./numbering";
import { logActivity } from "./activity";

const back = (path: string, params: Record<string, string>): never =>
  redirect(path + (path.includes("?") ? "&" : "?") + new URLSearchParams(params).toString());

const isRedirect = (e: any) => typeof e?.digest === "string" && e.digest.startsWith("NEXT_REDIRECT");

// ---------------- Students ----------------
/** New student + optional class + payment plan (TCC style) */
export async function createStudent(fd: FormData) {
  const session = await requireSession(FINANCE_ROLES);
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const name = g("name_kh");
  if (!name) back("/students/new", { err: "សូមបញ្ចូលឈ្មោះសិស្ស" });
  const classId = Number(g("class_id") || 0);
  const plan = g("plan") || "UNPAID";
  const method = g("method") || "CASH";
  const leadId = Number(g("lead_id") || 0);
  const today = todayISO();
  let studentId = 0;
  let invoiceId = 0;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const code = await nextNumber("students", "code", `STD-${today.slice(0, 4)}-`, 4, client);
    const s = await client.query(
      `INSERT INTO students (code,name_kh,name_en,gender,dob,phone,email,address,parent_name,parent_phone,telegram_chat_id,photo,status,note,registered_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
      [code, name, g("name_en"), g("gender") || "M", g("dob") || null, g("phone"), g("email"), g("address"), g("parent_name"),
        g("parent_phone"), g("telegram_chat_id"), g("photo"), g("status") || "ACTIVE", g("note"), g("registered_at") || today]
    );
    studentId = s.rows[0].id;

    if (classId) {
      const c = (await client.query(
        "SELECT c.id, c.name, c.capacity, co.name AS course, co.fee, (SELECT COUNT(*) FROM enrollments e WHERE e.class_id=c.id AND e.status='STUDYING')::int AS size FROM classes c JOIN courses co ON co.id=c.course_id WHERE c.id=$1",
        [classId]
      )).rows[0];
      if (c && c.capacity && c.size >= c.capacity) throw new Error(`ថ្នាក់ ${c.name} ពេញហើយ (${c.size}/${c.capacity})`);
      await client.query("INSERT INTO enrollments (student_id,class_id,plan) VALUES ($1,$2,$3)", [studentId, classId, plan]);
      const fee = Number(g("fee") || c.fee || 0);
      const discount = Number(g("discount") || 0);

      if (plan === "MONTHLY") {
        const months = Math.max(1, Number(g("months") || 1));
        const per = Number(g("monthly") || 0) || Math.round(((fee - discount) / months) * 100) / 100;
        for (let i = 0; i < months; i++) {
          const num = await nextNumber("invoices", "number", `INV-${ym()}-`, 4, client);
          const r = await client.query(
            "INSERT INTO invoices (number,student_id,class_id,description,amount,due_date,kind) VALUES ($1,$2,$3,$4,$5,$6,'MONTHLY') RETURNING id",
            [num, studentId, classId, `ការបង់រំលស់ខែ ${i + 1}/${months} — ${c.course}`, per, addMonths(today, i)]
          );
          if (i === 0) invoiceId = r.rows[0].id;
        }
        if (fd.get("pay_first") === "on" && invoiceId) {
          await client.query("INSERT INTO payments (invoice_id,amount,method,receipt_no) VALUES ($1,$2,$3,$4)", [invoiceId, per, method, await receiptNo(today, client)]);
        }
      } else if (plan !== "FREE") {
        const num = await nextNumber("invoices", "number", `INV-${ym()}-`, 4, client);
        const r = await client.query(
          "INSERT INTO invoices (number,student_id,class_id,description,amount,discount,due_date,kind) VALUES ($1,$2,$3,$4,$5,$6,$7,'TUITION') RETURNING id",
          [num, studentId, classId, c.course, fee, discount, g("due_date") || addMonths(today, 0)]
        );
        invoiceId = r.rows[0].id;
        const pay = plan === "FULL" ? fee - discount : plan === "PARTIAL" ? Number(g("pay") || 0) : 0;
        if (pay > 0) {
          await client.query("INSERT INTO payments (invoice_id,amount,method,receipt_no) VALUES ($1,$2,$3,$4)", [invoiceId, pay, method, await receiptNo(today, client)]);
        }
      }
    }
    if (leadId) await client.query("UPDATE leads SET status='ENROLLED' WHERE id=$1", [leadId]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    if (isRedirect(e)) throw e;
    back("/students/new", { err: (e as Error).message });
  } finally {
    client.release();
  }
  await logActivity(session, "បន្ថែមសិស្សថ្មី", `${name} (${plan})`);
  revalidatePath("/", "layout");
  if (invoiceId) back(`/invoices/${invoiceId}`, { ok: "បានបង្កើតសិស្សថ្មី និងវិក្កយបត្ររួចរាល់" });
  back(`/students/${studentId}`, { ok: "បានបង្កើតសិស្សថ្មីរួចរាល់" });
}

export async function saveStudentPhoto(studentId: number, fd: FormData) {
  await requireSession();
  const photo = String(fd.get("photo") || "");
  if (photo && !photo.startsWith("data:image/")) back(`/students/${studentId}`, { err: "រូបភាពមិនត្រឹមត្រូវ" });
  await sql("UPDATE students SET photo=$1 WHERE id=$2", [photo, studentId]);
  revalidatePath(`/students/${studentId}`);
  back(`/students/${studentId}`, { ok: "បានរក្សាទុករូបថត" });
}

export async function setEnrollmentStatus(classId: number, studentId: number, ret: string, fd: FormData) {
  await requireSession();
  const status = String(fd.get("status") || "STUDYING");
  if (!OPTIONS.enrollStatus[status]) back(ret, { err: "ស្ថានភាពមិនត្រឹមត្រូវ" });
  await sql("UPDATE enrollments SET status=$1 WHERE class_id=$2 AND student_id=$3", [status, classId, studentId]);
  revalidatePath(ret);
  back(ret, { ok: "បានប្តូរស្ថានភាព" });
}

export async function moveStudent(oldClassId: number, studentId: number, fd: FormData) {
  await requireSession(FINANCE_ROLES);
  const newClass = Number(fd.get("class_id") || 0);
  const ret = `/students/${studentId}`;
  if (!newClass) back(ret, { err: "សូមជ្រើសថ្នាក់ថ្មី" });
  try {
    await sql("UPDATE enrollments SET class_id=$1, status='STUDYING' WHERE class_id=$2 AND student_id=$3", [newClass, oldClassId, studentId]);
  } catch {
    back(ret, { err: "សិស្សមានក្នុងថ្នាក់នោះរួចហើយ" });
  }
  revalidatePath(ret);
  back(ret, { ok: "បានប្តូរថ្នាក់" });
}

// ---------------- Finance ----------------
export async function cancelInvoice(invoiceId: number, undo: boolean) {
  const session = await requireSession(["ADMIN", "ACCOUNTANT"]);
  await logActivity(session, undo ? "ស្តារវិក្កយបត្រ" : "លុបចោលវិក្កយបត្រ", `#${invoiceId}`);
  await sql("UPDATE invoices SET cancelled=$1 WHERE id=$2", [!undo, invoiceId]);
  revalidatePath("/", "layout");
  back(`/invoices/${invoiceId}`, { ok: undo ? "បានស្តារវិក្កយបត្រ" : "បានលុបចោលវិក្កយបត្រ" });
}

export async function addMonthlyInvoice(studentId: number, fd: FormData) {
  await requireSession(FINANCE_ROLES);
  const amount = Number(fd.get("amount") || 0);
  if (!(amount > 0)) back(`/students/${studentId}`, { err: "ទឹកប្រាក់មិនត្រឹមត្រូវ" });
  const num = await nextNumber("invoices", "number", `INV-${ym()}-`);
  const r = await one<{ id: number }>(
    "INSERT INTO invoices (number,student_id,class_id,description,amount,due_date,kind) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id",
    [num, studentId, Number(fd.get("class_id") || 0) || null, String(fd.get("description") || "ការបង់រំលស់ខែ"), amount, String(fd.get("due_date") || todayISO()), String(fd.get("kind") || "MONTHLY")]
  );
  revalidatePath("/", "layout");
  back(`/invoices/${r!.id}`, { ok: "បានបង្កើតវិក្កយបត្រ" });
}

export async function paySalary(personType: "TEACHER" | "STAFF", personId: number, month: string, fd: FormData) {
  const session = await requireSession(["ADMIN", "ACCOUNTANT"]);
  const amount = Number(fd.get("amount") || 0);
  const method = String(fd.get("method") || "CASH");
  const ret = `/salary?month=${month}`;
  if (!(amount > 0)) back(ret, { err: "ទឹកប្រាក់មិនត្រឹមត្រូវ" });
  const p = await one<any>(`SELECT name FROM ${personType === "TEACHER" ? "teachers" : "staff"} WHERE id=$1`, [personId]);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const e = await client.query(
      "INSERT INTO expenses (expense_date,category,description,amount,method,supplier) VALUES (CURRENT_DATE,$1,$2,$3,$4,$5) RETURNING id",
      [personType === "TEACHER" ? "SALARY_TEACHER" : "SALARY_STAFF", `ប្រាក់ខែ ${month} — ${p?.name}`, amount, method, p?.name || ""]
    );
    await client.query("INSERT INTO salary_payments (person_type,person_id,month,amount,expense_id) VALUES ($1,$2,$3,$4,$5)", [personType, personId, month, amount, e.rows[0].id]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    back(ret, { err: (e as any)?.code === "23505" ? "បានបើកប្រាក់ខែខែនេះរួចហើយ" : (e as Error).message });
  } finally {
    client.release();
  }
  await logActivity(session, "បើកប្រាក់ខែ", `${p?.name} ${month} $${amount}`);
  revalidatePath("/", "layout");
  back(ret, { ok: `បានបើកប្រាក់ខែ ${p?.name} ${money(amount)} (កត់ត្រាជាចំណាយ)` });
}

export async function undoSalary(id: number, month: string) {
  await requireSession(["ADMIN"]);
  const r = await one<any>("SELECT expense_id FROM salary_payments WHERE id=$1", [id]);
  if (r?.expense_id) await sql("DELETE FROM expenses WHERE id=$1", [r.expense_id]);
  await sql("DELETE FROM salary_payments WHERE id=$1", [id]);
  revalidatePath("/", "layout");
  back(`/salary?month=${month}`, { ok: "បានលុបការបើកប្រាក់ខែ" });
}

// ---------------- Attendance (monthly grid) ----------------
export async function saveAttendanceMonth(classId: number, month: string, fd: FormData) {
  const s = await requireSession();
  const data = JSON.parse(String(fd.get("data") || "{}")) as Record<string, string>; // "studentId|YYYY-MM-DD" -> P/A/L/E/""
  const notify = fd.get("notify") === "on";
  const today = todayISO();
  const absentToday: number[] = [];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const [k, v] of Object.entries(data)) {
      const [sid, d] = k.split("|");
      if (!/^\d+$/.test(sid) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      if (!v) {
        await client.query("DELETE FROM attendance WHERE class_id=$1 AND student_id=$2 AND att_date=$3", [classId, Number(sid), d]);
      } else if (OPTIONS.attendance[v]) {
        await client.query(
          `INSERT INTO attendance (class_id,student_id,att_date,status) VALUES ($1,$2,$3,$4)
           ON CONFLICT (class_id,student_id,att_date) DO UPDATE SET status=EXCLUDED.status`,
          [classId, Number(sid), d, v]
        );
        if (v === "A" && d === today) absentToday.push(Number(sid));
      }
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  let note = "";
  if (notify && absentToday.length) {
    const cls = await one<any>("SELECT name FROM classes WHERE id=$1", [classId]);
    const { school } = await telegramConfig();
    let sent = 0, fail = 0;
    for (const sid of absentToday) {
      const st = await one<any>("SELECT id, name_kh, telegram_chat_id FROM students WHERE id=$1", [sid]);
      if (!st?.telegram_chat_id) { fail++; continue; }
      const err = await sendTelegram(
        st.telegram_chat_id,
        `🏫 <b>${esc(school)}</b>\n\nសូមជម្រាបជូនលោក/លោកស្រីអាណាព្យាបាល៖\nសិស្ស <b>${esc(st.name_kh)}</b> <b>អវត្តមាន</b> នៅថ្ងៃនេះ (${date(today)})\nថ្នាក់: ${esc(cls?.name)}\n\nសូមអរគុណ 🙏`,
        { studentId: sid, kind: "ABSENT" }
      );
      err ? fail++ : sent++;
    }
    note = ` · Telegram: ផ្ញើបាន ${sent}${fail ? `, មិនបាន ${fail}` : ""}`;
  }
  await logActivity(s, "កត់ត្រាវត្តមាន", `ថ្នាក់ #${classId} ខែ ${month} (${Object.keys(data).length} ក្រឡា)`);
  revalidatePath("/attendance");
  back(`/attendance?class=${classId}&month=${month}`, { ok: "បានរក្សាទុកវត្តមាន" + note });
}

// ---------------- Telegram ----------------
export async function sendStudentMessage(studentId: number, fd: FormData) {
  await requireSession();
  const text = String(fd.get("message") || "").trim();
  const ret = `/students/${studentId}`;
  if (!text) back(ret, { err: "សូមសរសេរសារ" });
  const st = await one<any>("SELECT telegram_chat_id FROM students WHERE id=$1", [studentId]);
  const { school } = await telegramConfig();
  const err = await sendTelegram(st?.telegram_chat_id || "", `🏫 <b>${esc(school)}</b>\n\n${esc(text)}`, { studentId, kind: "CUSTOM" });
  back(ret, err ? { err } : { ok: "បានផ្ញើសារទៅ Telegram អាណាព្យាបាល" });
}

async function sendMany(students: any[], build: (s: any) => string, kind: string) {
  let sent = 0, skipped = 0, failed = 0;
  for (const s of students) {
    if (!s.telegram_chat_id) { skipped++; continue; }
    const err = await sendTelegram(s.telegram_chat_id, build(s), { studentId: s.id, kind });
    err ? failed++ : sent++;
  }
  return `ផ្ញើបាន ${sent} នាក់` + (skipped ? ` · មិនទាន់ភ្ជាប់ Telegram ${skipped}` : "") + (failed ? ` · បរាជ័យ ${failed}` : "");
}

export async function sendClassMessage(classId: number, fd: FormData) {
  await requireSession();
  const text = String(fd.get("message") || "").trim();
  const ret = String(fd.get("_return") || `/classes/${classId}`);
  if (!text) back(ret, { err: "សូមសរសេរសារ" });
  const { token, school } = await telegramConfig();
  if (!token) back(ret, { err: "មិនទាន់កំណត់ Telegram Bot Token (ការកំណត់)" });
  const cls = await one<any>("SELECT name FROM classes WHERE id=$1", [classId]);
  const students = await sql<any>(
    "SELECT s.id, s.name_kh, s.telegram_chat_id FROM enrollments e JOIN students s ON s.id=e.student_id WHERE e.class_id=$1 AND e.status='STUDYING'", [classId]
  );
  const r = await sendMany(students, (s) => `🏫 <b>${esc(school)}</b>\nថ្នាក់: ${esc(cls?.name)}\nសិស្ស: ${esc(s.name_kh)}\n\n${esc(text)}`, "CLASS");
  back(ret, { ok: r });
}

export async function broadcastMessage(fd: FormData) {
  await requireSession(["ADMIN", "ACCOUNTANT", "STAFF"]);
  const text = String(fd.get("message") || "").trim();
  if (!text) back("/notifications", { err: "សូមសរសេរសារ" });
  const { token, school } = await telegramConfig();
  if (!token) back("/notifications", { err: "មិនទាន់កំណត់ Telegram Bot Token (ការកំណត់)" });
  const students = await sql<any>("SELECT id, name_kh, telegram_chat_id FROM students WHERE status='ACTIVE' AND telegram_chat_id<>''");
  const r = await sendMany(students, () => `🏫 <b>${esc(school)}</b>\n\n${esc(text)}`, "CUSTOM");
  back("/notifications", { ok: r });
}

export async function sendPaymentReminders(fd: FormData) {
  await requireSession(FINANCE_ROLES);
  const ids = fd.getAll("invoice").map(Number).filter(Boolean);
  if (!ids.length) back("/notifications", { err: "សូមជ្រើសវិក្កយបត្រ" });
  const { token, school } = await telegramConfig();
  if (!token) back("/notifications", { err: "មិនទាន់កំណត់ Telegram Bot Token (ការកំណត់)" });
  const rows = await sql<any>(
    `SELECT i.id, i.number, i.description, i.due_date, s.id AS sid, s.name_kh, s.telegram_chat_id,
       i.amount - i.discount - COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id=i.id),0) AS balance
     FROM invoices i JOIN students s ON s.id=i.student_id WHERE i.id = ANY($1::int[])`, [ids]
  );
  const r = await sendMany(
    rows.map((x) => ({ ...x, id: x.sid })),
    (x) => `🏫 <b>${esc(school)}</b>\n\n🔔 <b>រំលឹកការបង់ប្រាក់</b>\nសិស្ស: <b>${esc(x.name_kh)}</b>\nវិក្កយបត្រ: ${esc(x.number)}\nបរិយាយ: ${esc(x.description)}\nទឹកប្រាក់ត្រូវបង់: <b>${money(x.balance)}</b>\nថ្ងៃកំណត់: ${date(x.due_date)}\n\nសូមអរគុណ 🙏`,
    "PAYMENT"
  );
  back("/notifications", { ok: r });
}

export async function sendInvoiceTelegram(invoiceId: number) {
  await requireSession(FINANCE_ROLES);
  const i = await one<any>(
    `SELECT i.*, s.id AS sid, s.name_kh, s.telegram_chat_id, COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id=i.id),0) AS paid
     FROM invoices i JOIN students s ON s.id=i.student_id WHERE i.id=$1`, [invoiceId]
  );
  const { school } = await telegramConfig();
  const total = i.amount - i.discount;
  const err = await sendTelegram(
    i.telegram_chat_id,
    `🏫 <b>${esc(school)}</b>\n\n🧾 <b>វិក្កយបត្រ ${esc(i.number)}</b>\nសិស្ស: <b>${esc(i.name_kh)}</b>\n${esc(i.description)}\nសរុប: ${money(total)}\nបានបង់: ${money(i.paid)}\nនៅជំពាក់: <b>${money(Math.max(0, total - i.paid))}</b>\nថ្ងៃកំណត់: ${date(i.due_date)}`,
    { studentId: i.sid, kind: "PAYMENT" }
  );
  back(`/invoices/${invoiceId}`, err ? { err } : { ok: "បានផ្ញើវិក្កយបត្រទៅ Telegram" });
}

export async function sendExamResults(examId: number) {
  await requireSession();
  const ex = await one<any>("SELECT e.*, c.name AS class_name FROM exams e JOIN classes c ON c.id=e.class_id WHERE e.id=$1", [examId]);
  const { token, school } = await telegramConfig();
  if (!token) back(`/exams/${examId}`, { err: "មិនទាន់កំណត់ Telegram Bot Token (ការកំណត់)" });
  const rows = await sql<any>(
    "SELECT s.id, s.name_kh, s.telegram_chat_id, r.score FROM exam_results r JOIN students s ON s.id=r.student_id WHERE r.exam_id=$1 AND r.score IS NOT NULL", [examId]
  );
  const r = await sendMany(rows, (x) => `🏫 <b>${esc(school)}</b>\n\n📝 <b>លទ្ធផល${esc(ex.name)}</b>\nថ្នាក់: ${esc(ex.class_name)}\nសិស្ស: <b>${esc(x.name_kh)}</b>\nពិន្ទុ: <b>${x.score} / ${ex.max_score}</b>`, "RESULT");
  back(`/exams/${examId}`, { ok: r });
}

// ---------------- Settings ----------------
export async function saveTelegramSettings(fd: FormData) {
  await requireSession(["ADMIN"]);
  const token = String(fd.get("telegram_bot_token") || "").trim();
  let username = "";
  let msg = "បានរក្សាទុក";
  if (token) {
    try {
      const me = await tgApi(token, "getMe", {});
      if (!me.ok) back("/settings", { err: "Bot Token មិនត្រឹមត្រូវ: " + (me.description || "") });
      username = me.result.username;
      const h = await headers();
      const host = h.get("x-forwarded-host") || h.get("host");
      const proto = h.get("x-forwarded-proto") || "https";
      const secret = crypto.randomBytes(16).toString("hex");
      const hook = await tgApi(token, "setWebhook", { url: `${proto}://${host}/api/telegram`, secret_token: secret, allowed_updates: ["message"] });
      await sql("UPDATE settings SET telegram_secret=$1 WHERE id=1", [secret]);
      msg = hook.ok ? `បានភ្ជាប់ Bot @${username} រួចរាល់` : `បានរក្សាទុក ប៉ុន្តែ Webhook មិនដំណើរការ: ${hook.description}`;
    } catch (e) {
      if (isRedirect(e)) throw e;
      back("/settings", { err: "មិនអាចភ្ជាប់ Telegram: " + (e as Error).message });
    }
  }
  await sql("UPDATE settings SET telegram_bot_token=$1, telegram_bot_username=$2, notify_absent=$3 WHERE id=1", [token, username, fd.get("notify_absent") === "on"]);
  back("/settings", { ok: msg });
}

export async function saveLogo(fd: FormData) {
  await requireSession(["ADMIN"]);
  const logo = String(fd.get("logo") || "");
  if (logo && !logo.startsWith("data:image/")) back("/settings", { err: "រូបភាពមិនត្រឹមត្រូវ" });
  await sql("UPDATE settings SET logo=$1 WHERE id=1", [logo]);
  revalidatePath("/", "layout");
  back("/settings", { ok: "បានរក្សាទុកឡូហ្គោ" });
}

// ---------------- Certificates ----------------
export async function issueCertificates(kind: string, studentIds: number[], course: string, title: string, grade: string) {
  await requireSession();
  if (!OPTIONS.certKind[kind]) return { error: "ប្រភេទមិនត្រឹមត្រូវ" };
  const out: Record<number, string> = {};
  const y = todayISO().slice(0, 4);
  const prefix = kind === "IDCARD" ? `ID-${y}-` : kind === "APPRECIATION" ? `AWD-${y}-` : `CERT-${y}-`;
  for (const sid of studentIds.slice(0, 200)) {
    const number = await nextNumber("certificates", "number", prefix);
    await sql("INSERT INTO certificates (number,student_id,kind,course,title,grade) VALUES ($1,$2,$3,$4,$5,$6)", [number, sid, kind, course, title, grade]);
    out[sid] = number;
  }
  revalidatePath("/r/certificates");
  return { numbers: out };
}
