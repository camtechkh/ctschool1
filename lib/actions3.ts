"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { one, pool } from "./db";
import { requireSession } from "./auth";
import { FINANCE_ROLES } from "./modules";
import { OPTIONS } from "./options";
import { logActivity } from "./activity";

const back = (path: string, params: Record<string, string>): never =>
  redirect(path + (path.includes("?") ? "&" : "?") + new URLSearchParams(params).toString());

// ---------- Staff / teacher attendance (monthly grid) ----------
export async function saveStaffAttendance(month: string, fd: FormData) {
  const s = await requireSession(["ADMIN", "ACCOUNTANT", "STAFF"]);
  const data = JSON.parse(String(fd.get("data") || "{}")) as Record<string, string>; // "T12|YYYY-MM-DD" -> P/A/L/E/""
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const [k, v] of Object.entries(data)) {
      const [pid, d] = k.split("|");
      const m = pid.match(/^([TS])(\d+)$/);
      if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      const type = m[1] === "T" ? "TEACHER" : "STAFF";
      if (!v) await client.query("DELETE FROM staff_attendance WHERE person_type=$1 AND person_id=$2 AND att_date=$3", [type, Number(m[2]), d]);
      else if (OPTIONS.attendance[v]) {
        await client.query(
          `INSERT INTO staff_attendance (person_type,person_id,att_date,status) VALUES ($1,$2,$3,$4)
           ON CONFLICT (person_type,person_id,att_date) DO UPDATE SET status=EXCLUDED.status`,
          [type, Number(m[2]), d, v]
        );
      }
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  await logActivity(s, "កត់ត្រាវត្តមានបុគ្គលិក", `ខែ ${month} (${Object.keys(data).length} ក្រឡា)`);
  revalidatePath("/staff-attendance");
  back(`/staff-attendance?month=${month}`, { ok: "បានរក្សាទុកវត្តមានបុគ្គលិក" });
}

// ---------- Books ----------
export async function sellBook(fd: FormData) {
  const s = await requireSession(FINANCE_ROLES);
  const bookId = Number(fd.get("book_id") || 0);
  const qty = Math.max(1, Number(fd.get("qty") || 1));
  const studentId = Number(fd.get("student_id") || 0) || null;
  const method = String(fd.get("method") || "CASH");
  const date = String(fd.get("sale_date") || "") || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const b = await one<any>("SELECT * FROM books WHERE id=$1", [bookId]);
  if (!b) back("/books", { err: "សូមជ្រើសសៀវភៅ" });
  if (b.stock < qty) back("/books", { err: `ស្តុកមិនគ្រប់ (នៅសល់ ${b.stock})` });
  const price = fd.get("price") ? Number(fd.get("price")) : Number(b.price);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inc = await client.query(
      "INSERT INTO incomes (income_date,category,description,amount,method,student_id) VALUES ($1,'BOOK',$2,$3,$4,$5) RETURNING id",
      [date, `លក់សៀវភៅ ${b.title} x${qty}`, price * qty, method, studentId]
    );
    await client.query("INSERT INTO book_sales (book_id,student_id,qty,price,method,sale_date,income_id) VALUES ($1,$2,$3,$4,$5,$6,$7)", [bookId, studentId, qty, price, method, date, inc.rows[0].id]);
    await client.query("UPDATE books SET stock = stock - $1 WHERE id=$2", [qty, bookId]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    back("/books", { err: (e as Error).message });
  } finally {
    client.release();
  }
  await logActivity(s, "លក់សៀវភៅ", `${b.title} x${qty} $${price * qty}`);
  revalidatePath("/", "layout");
  back("/books", { ok: `បានលក់ ${b.title} x${qty} (កត់ត្រាជាចំណូល)` });
}

export async function deleteBookSale(id: number) {
  const s = await requireSession(["ADMIN", "ACCOUNTANT"]);
  const r = await one<any>("SELECT * FROM book_sales WHERE id=$1", [id]);
  if (r) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("UPDATE books SET stock = stock + $1 WHERE id=$2", [r.qty, r.book_id]);
      if (r.income_id) await client.query("DELETE FROM incomes WHERE id=$1", [r.income_id]);
      await client.query("DELETE FROM book_sales WHERE id=$1", [id]);
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
    await logActivity(s, "លុបការលក់សៀវភៅ", `#${id}`);
  }
  revalidatePath("/", "layout");
  back("/books", { ok: "បានលុបការលក់ (ស្តុកត្រឡប់វិញ)" });
}

export async function stockInBook(fd: FormData) {
  const s = await requireSession(FINANCE_ROLES);
  const bookId = Number(fd.get("book_id") || 0);
  const qty = Number(fd.get("qty") || 0);
  const cost = Number(fd.get("cost") || 0);
  const asExpense = fd.get("expense") === "on";
  const b = await one<any>("SELECT * FROM books WHERE id=$1", [bookId]);
  if (!b || qty <= 0) back("/books", { err: "សូមជ្រើសសៀវភៅ និងចំនួន" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    let expenseId: number | null = null;
    if (asExpense && cost > 0) {
      const e = await client.query(
        "INSERT INTO expenses (expense_date,category,description,amount,method,supplier) VALUES (CURRENT_DATE,'SUPPLIES',$1,$2,$3,$4) RETURNING id",
        [`ទិញសៀវភៅ ${b.title} x${qty}`, cost * qty, String(fd.get("method") || "CASH"), String(fd.get("supplier") || "")]
      );
      expenseId = e.rows[0].id;
    }
    await client.query("INSERT INTO book_stock_in (book_id,qty,cost,expense_id,note) VALUES ($1,$2,$3,$4,$5)", [bookId, qty, cost, expenseId, String(fd.get("note") || "")]);
    await client.query("UPDATE books SET stock = stock + $1, cost = CASE WHEN $2 > 0 THEN $2 ELSE cost END WHERE id=$3", [qty, cost, bookId]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    back("/books", { err: (e as Error).message });
  } finally {
    client.release();
  }
  await logActivity(s, "បញ្ចូលស្តុកសៀវភៅ", `${b.title} +${qty}`);
  revalidatePath("/books");
  back("/books", { ok: `បានបញ្ចូលស្តុក ${b.title} +${qty}` });
}
