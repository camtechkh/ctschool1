"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql, one, pool } from "./db";
import { RESOURCES } from "./resources";
import { createSession, destroySession, requireSession, getSession } from "./auth";
import { logActivity } from "./activity";

const back = (path: string, params: Record<string, string>) =>
  redirect(path + (path.includes("?") ? "&" : "?") + new URLSearchParams(params).toString());

function pgError(e: any): string {
  if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e;
  if (e?.code === "23505") return "ទិន្នន័យនេះមានរួចហើយ (ស្ទួន)";
  if (e?.code === "23503") return "មិនអាចលុបបាន ព្រោះមានទិន្នន័យផ្សេងទៀតភ្ជាប់ជាមួយ";
  return e?.message || "មានបញ្ហា";
}

async function nextCode(table: string, column: string, prefix: string, pad = 4) {
  const r = await one<{ v: string }>(
    `SELECT ${column} AS v FROM ${table} WHERE ${column} LIKE $1 ORDER BY LENGTH(${column}) DESC, ${column} DESC LIMIT 1`,
    [prefix + "%"]
  );
  const n = r ? parseInt(r.v.slice(prefix.length), 10) || 0 : 0;
  return prefix + String(n + 1).padStart(pad, "0");
}

// ---------- Auth ----------
export async function login(_: unknown, fd: FormData) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const u = await one<any>("SELECT * FROM users WHERE LOWER(email)=$1 AND active", [email]);
  if (!u || !bcrypt.compareSync(password, u.password_hash)) return { error: "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ", email };
  await createSession({ id: u.id, name: u.name, email: u.email, role: u.role });
  await sql("UPDATE users SET last_login_at=NOW(), login_count=COALESCE(login_count,0)+1 WHERE id=$1", [u.id]);
  await logActivity({ id: u.id, name: u.name, email: u.email, role: u.role }, "ចូលប្រព័ន្ធ");
  redirect("/dashboard");
}

export async function logout() {
  await logActivity(await getSession(), "ចាកចេញ");
  await destroySession();
  redirect("/login");
}

// ---------- Generic save / delete ----------
export async function saveRecord(key: string, fd: FormData) {
  const res = RESOURCES[key];
  if (!res) throw new Error("Unknown resource");
  const session = await requireSession(res.adminOnly ? ["ADMIN"] : undefined);
  const id = Number(fd.get("id") || 0);
  const ret = String(fd.get("_return") || `/r/${key}`);

  const cols: string[] = [];
  const vals: unknown[] = [];
  try {
    for (const f of res.fields) {
      let raw = fd.get(f.name);
      let v: unknown = raw === null ? null : String(raw).trim();
      if (f.type === "password") {
        if (!v) {
          if (!id) throw new Error("សូមបញ្ចូលពាក្យសម្ងាត់");
          continue;
        }
        cols.push("password_hash");
        vals.push(bcrypt.hashSync(String(v), 10));
        continue;
      }
      if (v === "" || v === null) {
        if (f.auto === "code" && res.codePrefix) v = await nextCode(res.table, f.name, res.codePrefix(), res.key === "students" ? 4 : 3);
        else if (f.auto === "invoice") {
          const t = new Date(Date.now() + 7 * 3600e3);
          v = await nextCode("invoices", "number", `INV-${t.getUTCFullYear()}${String(t.getUTCMonth() + 1).padStart(2, "0")}-`);
        } else if (f.required) throw new Error(`សូមបំពេញ «${f.label}»`);
        else v = f.type === "number" ? 0 : f.type === "date" || f.type === "select" && f.ref ? null : "";
      } else if (f.type === "number") {
        v = Number(v);
        if (Number.isNaN(v)) throw new Error(`«${f.label}» ត្រូវតែជាលេខ`);
      } else if (f.type === "select" && f.ref) {
        v = Number(v);
      }
      if (f.type === "email" && typeof v === "string") v = v.toLowerCase();
      cols.push(f.name);
      vals.push(v);
    }

    if (id) {
      const set = cols.map((c, i) => `${c}=$${i + 1}`).join(", ");
      await sql(`UPDATE ${res.table} SET ${set} WHERE id=$${cols.length + 1}`, [...vals, id]);
    } else {
      const ph = cols.map((_, i) => `$${i + 1}`).join(", ");
      await sql(`INSERT INTO ${res.table} (${cols.join(", ")}) VALUES (${ph})`, vals);
    }
  } catch (e) {
    const msg = pgError(e);
    back(ret, { err: msg, ...(id ? { edit: String(id) } : { new: "1" }) });
  }
  await logActivity(session, id ? "កែប្រែ" : "បន្ថែម", `${res.title}${id ? " #" + id : ""} ${String(fd.get("name") || fd.get("name_kh") || fd.get("title") || fd.get("description") || fd.get("number") || "")}`);
  revalidatePath("/", "layout");
  back(ret, { ok: id ? "បានកែប្រែរួចរាល់" : "បានរក្សាទុករួចរាល់" });
}

export async function deleteRecord(key: string, id: number, ret?: string) {
  const res = RESOURCES[key];
  if (!res) throw new Error("Unknown resource");
  const s = await requireSession(res.adminOnly ? ["ADMIN"] : ["ADMIN", "ACCOUNTANT", "STAFF"]);
  const to = ret || `/r/${key}`;
  if (key === "users" && id === s.id) back(to, { err: "មិនអាចលុបគណនីខ្លួនឯងបានទេ" });
  try {
    await sql(`DELETE FROM ${res.table} WHERE id=$1`, [id]);
  } catch (e) {
    back(to, { err: pgError(e) });
  }
  await logActivity(s, "លុប", `${res.title} #${id}`);
  revalidatePath("/", "layout");
  back(to, { ok: "បានលុបរួចរាល់" });
}

// ---------- Academic: enrollment ----------
export async function enrollStudent(classId: number, fd: FormData) {
  await requireSession(["ADMIN", "ACCOUNTANT", "STAFF"]);
  const studentId = Number(fd.get("student_id"));
  const makeInvoice = fd.get("invoice") === "on";
  const to = `/classes/${classId}`;
  try {
    await sql("INSERT INTO enrollments (student_id,class_id) VALUES ($1,$2)", [studentId, classId]);
    if (makeInvoice) await createCourseInvoice(studentId, classId);
  } catch (e) {
    back(to, { err: pgError(e) });
  }
  revalidatePath(to);
  back(to, { ok: "បានបញ្ចូលសិស្សក្នុងថ្នាក់" });
}

async function createCourseInvoice(studentId: number, classId: number) {
  const c = await one<any>("SELECT co.name, co.fee FROM classes c JOIN courses co ON co.id=c.course_id WHERE c.id=$1", [classId]);
  if (!c) return null;
  const t = new Date(Date.now() + 7 * 3600e3);
  const number = await nextCode("invoices", "number", `INV-${t.getUTCFullYear()}${String(t.getUTCMonth() + 1).padStart(2, "0")}-`);
  const r = await one<{ id: number }>(
    "INSERT INTO invoices (number,student_id,description,amount,due_date) VALUES ($1,$2,$3,$4,CURRENT_DATE + 14) RETURNING id",
    [number, studentId, c.name, c.fee]
  );
  return r?.id ?? null;
}

export async function unenrollStudent(classId: number, studentId: number) {
  await requireSession(["ADMIN", "ACCOUNTANT", "STAFF"]);
  await sql("DELETE FROM enrollments WHERE class_id=$1 AND student_id=$2", [classId, studentId]);
  revalidatePath(`/classes/${classId}`);
  back(`/classes/${classId}`, { ok: "បានដកសិស្សចេញពីថ្នាក់" });
}

// ---------- Attendance ----------
export async function saveAttendance(classId: number, date: string, fd: FormData) {
  await requireSession();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const [k, v] of fd.entries()) {
      if (!k.startsWith("s_")) continue;
      const sid = Number(k.slice(2));
      await client.query(
        `INSERT INTO attendance (class_id,student_id,att_date,status) VALUES ($1,$2,$3,$4)
         ON CONFLICT (class_id,student_id,att_date) DO UPDATE SET status=EXCLUDED.status`,
        [classId, sid, date, String(v)]
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  revalidatePath("/attendance");
  back(`/attendance?class=${classId}&date=${date}`, { ok: "បានរក្សាទុកវត្តមាន" });
}

// ---------- Exams ----------
export async function saveScores(examId: number, fd: FormData) {
  await requireSession();
  const exam = await one<any>("SELECT max_score FROM exams WHERE id=$1", [examId]);
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("score_")) continue;
    const sid = Number(k.slice(6));
    const raw = String(v).trim();
    const score = raw === "" ? null : Math.min(Number(raw), exam?.max_score ?? 100);
    const remark = String(fd.get("remark_" + sid) || "");
    await sql(
      `INSERT INTO exam_results (exam_id,student_id,score,remark) VALUES ($1,$2,$3,$4)
       ON CONFLICT (exam_id,student_id) DO UPDATE SET score=EXCLUDED.score, remark=EXCLUDED.remark`,
      [examId, sid, score, remark]
    );
  }
  revalidatePath(`/exams/${examId}`);
  back(`/exams/${examId}`, { ok: "បានរក្សាទុកពិន្ទុ" });
}

// ---------- Finance ----------
export async function addPayment(invoiceId: number, fd: FormData) {
  const session = await requireSession(["ADMIN", "ACCOUNTANT", "STAFF"]);
  const to = `/invoices/${invoiceId}`;
  const amount = Number(fd.get("amount"));
  if (!(amount > 0)) back(to, { err: "ទឹកប្រាក់មិនត្រឹមត្រូវ" });
  const paidAt = String(fd.get("paid_at") || "") || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const { receiptNo } = await import("./numbering");
  await sql("INSERT INTO payments (invoice_id,amount,method,paid_at,note,receipt_no) VALUES ($1,$2,$3,$4,$5,$6)", [
    invoiceId, amount, String(fd.get("method") || "CASH"), paidAt, String(fd.get("note") || ""), await receiptNo(paidAt),
  ]);
  await logActivity(session, "ទទួលការទូទាត់", `វិក្កយបត្រ #${invoiceId} $${amount}`);
  revalidatePath("/", "layout");
  back(to, { ok: "បានទទួលការទូទាត់" });
}

export async function deletePayment(invoiceId: number, paymentId: number) {
  const session = await requireSession(["ADMIN"]);
  await logActivity(session, "លុបការទូទាត់", `វិក្កយបត្រ #${invoiceId} ការទូទាត់ #${paymentId}`);
  await sql("DELETE FROM payments WHERE id=$1 AND invoice_id=$2", [paymentId, invoiceId]);
  revalidatePath("/", "layout");
  back(`/invoices/${invoiceId}`, { ok: "បានលុបការទូទាត់" });
}

// ---------- Marketing & Enrollment ----------
export async function convertLead(leadId: number) {
  await requireSession(["ADMIN", "ACCOUNTANT", "STAFF"]);
  const l = await one<any>("SELECT * FROM leads WHERE id=$1", [leadId]);
  if (!l) back("/r/leads", { err: "រកមិនឃើញ" });
  back("/students/new", { lead: String(leadId) });
}

export async function enrollNew(fd: FormData) {
  await requireSession(["ADMIN", "ACCOUNTANT", "STAFF"]);
  const name = String(fd.get("name_kh") || "").trim();
  if (!name) back("/enroll", { err: "សូមបញ្ចូលឈ្មោះសិស្ស" });
  const classId = Number(fd.get("class_id") || 0);
  const leadId = Number(fd.get("lead_id") || 0);
  const pay = Number(fd.get("pay") || 0);
  let studentId = 0;
  let invoiceId: number | null = null;
  try {
    const code = await nextCode("students", "code", `STD-${new Date().getFullYear()}-`);
    const s = await one<{ id: number }>(
      `INSERT INTO students (code,name_kh,name_en,gender,phone,address,parent_name,parent_phone) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [code, name, fd.get("name_en") || "", fd.get("gender") || "M", fd.get("phone") || "", fd.get("address") || "", fd.get("parent_name") || "", fd.get("parent_phone") || ""]
    );
    studentId = s!.id;
    if (classId) {
      await sql("INSERT INTO enrollments (student_id,class_id) VALUES ($1,$2)", [studentId, classId]);
      invoiceId = await createCourseInvoice(studentId, classId);
      if (invoiceId && pay > 0) {
        await sql("INSERT INTO payments (invoice_id,amount,method) VALUES ($1,$2,$3)", [invoiceId, pay, String(fd.get("method") || "CASH")]);
      }
    }
    if (leadId) await sql("UPDATE leads SET status='ENROLLED' WHERE id=$1", [leadId]);
  } catch (e) {
    back("/enroll", { err: pgError(e) });
  }
  revalidatePath("/", "layout");
  if (invoiceId) back(`/invoices/${invoiceId}`, { ok: "ចុះឈ្មោះសិស្សថ្មីរួចរាល់" });
  back(`/students/${studentId}`, { ok: "ចុះឈ្មោះសិស្សថ្មីរួចរាល់" });
}

// ---------- Settings ----------
export async function saveSettings(fd: FormData) {
  await requireSession(["ADMIN"]);
  await sql(
    "UPDATE settings SET school_name=$1, school_name_en=$2, address=$3, phone=$4, email=$5, academic_year=$6, signer_name=$7, signer_title=$8 WHERE id=1",
    ["school_name", "school_name_en", "address", "phone", "email", "academic_year", "signer_name", "signer_title"].map((k) => String(fd.get(k) || ""))
  );
  revalidatePath("/", "layout");
  back("/settings", { ok: "បានរក្សាទុក" });
}

export async function changePassword(fd: FormData) {
  const s = await requireSession();
  const cur = String(fd.get("current") || "");
  const nw = String(fd.get("new") || "");
  const u = await one<any>("SELECT password_hash FROM users WHERE id=$1", [s.id]);
  if (!u || !bcrypt.compareSync(cur, u.password_hash)) back("/settings", { err: "ពាក្យសម្ងាត់បច្ចុប្បន្នមិនត្រឹមត្រូវ" });
  if (nw.length < 6) back("/settings", { err: "ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងហោចណាស់ 6 តួ" });
  await sql("UPDATE users SET password_hash=$1 WHERE id=$2", [bcrypt.hashSync(nw, 10), s.id]);
  back("/settings", { ok: "បានប្តូរពាក្យសម្ងាត់" });
}
