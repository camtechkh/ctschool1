// Config-driven list + form pages (/r/[key]). Every table/column name used in SQL
// comes from this file only, never from the browser.
import { optionList } from "./options";

export type Field = {
  name: string;
  label: string;
  type: "text" | "number" | "date" | "time" | "select" | "textarea" | "email" | "password";
  options?: string; // OPTIONS key
  ref?: { table: string; label: string; where?: string };
  required?: boolean;
  default?: string | number | (() => string);
  auto?: "code" | "invoice"; // left empty = generated
  half?: boolean;
};

export type Column = { key: string; label: string; fmt?: "money" | "date" | "datetime" | "badge"; options?: string; link?: boolean };

export type Resource = {
  key: string;
  table: string;
  module: string;
  title: string;
  titleEn: string;
  codePrefix?: () => string;
  from: string; // FROM clause, main table aliased as t
  select: string; // columns for the list
  search: string[];
  orderBy: string;
  columns: Column[];
  fields: Field[];
  filters?: { name: string; label: string; column: string; options: string }[];
  detail?: string; // e.g. "/students/" + id
  adminOnly?: boolean;
};

const year = () => new Date().getFullYear();
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

export const RESOURCES: Record<string, Resource> = {
  students: {
    key: "students", table: "students", module: "student", title: "សិស្ស", titleEn: "Students",
    codePrefix: () => `STD-${year()}-`,
    from: "students t",
    select: "t.*",
    search: ["t.code", "t.name_kh", "t.name_en", "t.phone"],
    orderBy: "t.id DESC",
    detail: "/students/",
    filters: [{ name: "status", label: "ស្ថានភាព", column: "t.status", options: "studentStatus" }],
    columns: [
      { key: "code", label: "កូដសិស្ស", link: true },
      { key: "name_kh", label: "ឈ្មោះ" },
      { key: "name_en", label: "ឈ្មោះឡាតាំង" },
      { key: "gender", label: "ភេទ", fmt: "badge", options: "gender" },
      { key: "phone", label: "ទូរស័ព្ទ" },
      { key: "address", label: "អាសយដ្ឋាន" },
      { key: "status", label: "ស្ថានភាព", fmt: "badge", options: "studentStatus" },
      { key: "registered_at", label: "ថ្ងៃចុះឈ្មោះ", fmt: "date" },
    ],
    fields: [
      { name: "code", label: "កូដសិស្ស (ទុកទទេ = បង្កើតស្វ័យប្រវត្តិ)", type: "text", auto: "code", half: true },
      { name: "registered_at", label: "ថ្ងៃចុះឈ្មោះ", type: "date", default: today, half: true },
      { name: "name_kh", label: "ឈ្មោះ (ខ្មែរ)", type: "text", required: true, half: true },
      { name: "name_en", label: "ឈ្មោះ (ឡាតាំង)", type: "text", half: true },
      { name: "gender", label: "ភេទ", type: "select", options: "gender", default: "M", half: true },
      { name: "dob", label: "ថ្ងៃខែឆ្នាំកំណើត", type: "date", half: true },
      { name: "phone", label: "លេខទូរស័ព្ទ", type: "text", half: true },
      { name: "address", label: "អាសយដ្ឋាន", type: "text", half: true },
      { name: "parent_name", label: "ឈ្មោះអាណាព្យាបាល", type: "text", half: true },
      { name: "parent_phone", label: "ទូរស័ព្ទអាណាព្យាបាល", type: "text", half: true },
      { name: "email", label: "អ៊ីមែល", type: "email", half: true },
      { name: "telegram_chat_id", label: "Telegram Chat ID អាណាព្យាបាល (ភ្ជាប់តាម Bot ដោយស្វ័យប្រវត្តិ)", type: "text", half: true },
      { name: "status", label: "ស្ថានភាពសិក្សា", type: "select", options: "studentStatus", default: "ACTIVE", half: true },
      { name: "note", label: "កំណត់ចំណាំ", type: "textarea" },
    ],
  },

  teachers: {
    key: "teachers", table: "teachers", module: "teacher", title: "គ្រូបង្រៀន", titleEn: "Teachers",
    codePrefix: () => "TCH-",
    from: "teachers t",
    select: "t.*, (SELECT COUNT(*) FROM classes c WHERE c.teacher_id=t.id AND c.status<>'DONE') AS class_count",
    search: ["t.code", "t.name", "t.phone", "t.subject"],
    orderBy: "t.code",
    filters: [{ name: "status", label: "ស្ថានភាព", column: "t.status", options: "activeStatus" }],
    columns: [
      { key: "code", label: "កូដ" },
      { key: "name", label: "ឈ្មោះ" },
      { key: "gender", label: "ភេទ", fmt: "badge", options: "gender" },
      { key: "subject", label: "មុខវិជ្ជា" },
      { key: "phone", label: "ទូរស័ព្ទ" },
      { key: "class_count", label: "ថ្នាក់កំពុងបង្រៀន" },
      { key: "salary_type", label: "ប្រភេទប្រាក់ខែ", fmt: "badge", options: "salaryType" },
      { key: "salary", label: "អត្រា", fmt: "money" },
      { key: "status", label: "ស្ថានភាព", fmt: "badge", options: "activeStatus" },
    ],
    fields: [
      { name: "code", label: "កូដ (ទុកទទេ = ស្វ័យប្រវត្តិ)", type: "text", auto: "code", half: true },
      { name: "name", label: "ឈ្មោះ", type: "text", required: true, half: true },
      { name: "gender", label: "ភេទ", type: "select", options: "gender", default: "M", half: true },
      { name: "subject", label: "មុខវិជ្ជា / ជំនាញ", type: "text", half: true },
      { name: "salary_type", label: "ប្រភេទប្រាក់ខែ", type: "select", options: "salaryType", default: "FIXED", half: true },
      { name: "telegram_chat_id", label: "Telegram Chat ID", type: "text", half: true },
      { name: "phone", label: "ទូរស័ព្ទ", type: "text", half: true },
      { name: "email", label: "អ៊ីមែល", type: "email", half: true },
      { name: "salary", label: "ប្រាក់ខែ / អត្រាក្នុងមួយម៉ោង ($)", type: "number", default: 0, half: true },
      { name: "hired_at", label: "ថ្ងៃចូលធ្វើការ", type: "date", default: today, half: true },
      { name: "status", label: "ស្ថានភាព", type: "select", options: "activeStatus", default: "ACTIVE", half: true },
    ],
  },

  courses: {
    key: "courses", table: "courses", module: "academic", title: "វគ្គសិក្សា", titleEn: "Courses",
    from: "courses t",
    select: "t.*, (SELECT COUNT(*) FROM classes c WHERE c.course_id=t.id) AS class_count",
    search: ["t.code", "t.name", "t.description"],
    orderBy: "t.code",
    columns: [
      { key: "code", label: "កូដ" },
      { key: "name", label: "ឈ្មោះវគ្គ" },
      { key: "description", label: "ខ្លឹមសារ" },
      { key: "hours", label: "ម៉ោង" },
      { key: "fee", label: "តម្លៃសិក្សា", fmt: "money" },
      { key: "class_count", label: "ថ្នាក់" },
      { key: "status", label: "ស្ថានភាព", fmt: "badge", options: "activeStatus" },
    ],
    fields: [
      { name: "code", label: "កូដវគ្គ", type: "text", required: true, half: true },
      { name: "name", label: "ឈ្មោះវគ្គ", type: "text", required: true, half: true },
      { name: "hours", label: "ចំនួនម៉ោង", type: "number", default: 60, half: true },
      { name: "fee", label: "តម្លៃសិក្សា ($)", type: "number", default: 0, half: true },
      { name: "status", label: "ស្ថានភាព", type: "select", options: "activeStatus", default: "ACTIVE", half: true },
      { name: "description", label: "ខ្លឹមសារ / កម្មវិធីសិក្សា", type: "textarea" },
    ],
  },

  classes: {
    key: "classes", table: "classes", module: "academic", title: "ថ្នាក់រៀន / កាលវិភាគ", titleEn: "Classes",
    codePrefix: () => `CLS-${year()}-`,
    from: "classes t JOIN courses co ON co.id=t.course_id LEFT JOIN teachers te ON te.id=t.teacher_id",
    select: `t.*, co.name AS course_name, te.name AS teacher_name,
      (SELECT COUNT(*) FROM enrollments e WHERE e.class_id=t.id AND e.status='STUDYING')::text || ' / ' || COALESCE(t.capacity,0) AS student_count,
      NULLIF(TRIM(COALESCE(t.days,'') || ' ' || COALESCE(t.start_time,'') || CASE WHEN t.end_time<>'' THEN '–' || t.end_time ELSE '' END), '') AS sched`,
    search: ["t.name", "t.code", "co.name", "te.name", "t.room"],
    orderBy: "CASE t.status WHEN 'RUNNING' THEN 0 WHEN 'UPCOMING' THEN 1 ELSE 2 END, t.code DESC",
    detail: "/classes/",
    filters: [{ name: "status", label: "ស្ថានភាព", column: "t.status", options: "classStatus" }],
    columns: [
      { key: "code", label: "លេខកូដ" },
      { key: "name", label: "ថ្នាក់", link: true },
      { key: "course_name", label: "វគ្គសិក្សា" },
      { key: "teacher_name", label: "គ្រូបង្រៀន" },
      { key: "sched", label: "កាលវិភាគ" },
      { key: "room", label: "បន្ទប់" },
      { key: "student_count", label: "សិស្ស" },
      { key: "start_date", label: "ចូលរៀន", fmt: "date" },
      { key: "status", label: "ស្ថានភាព", fmt: "badge", options: "classStatus" },
    ],
    fields: [
      { name: "code", label: "លេខកូដ (ទុកទទេ = ស្វ័យប្រវត្តិ)", type: "text", auto: "code", half: true },
      { name: "name", label: "ឈ្មោះថ្នាក់ (ឧ. Basic Office_Mon-Fri_08:00 AM–09:00 AM)", type: "text", required: true, half: true },
      { name: "course_id", label: "វគ្គសិក្សា", type: "select", ref: { table: "courses", label: "name" }, required: true, half: true },
      { name: "teacher_id", label: "គ្រូបង្រៀន", type: "select", ref: { table: "teachers", label: "name", where: "status='ACTIVE'" }, half: true },
      { name: "days", label: "ថ្ងៃរៀន (ឧ. Mon,Tue,Wed,Thu,Fri ឬ Sat,Sun)", type: "text", default: "Mon,Tue,Wed,Thu,Fri", half: true },
      { name: "room", label: "បន្ទប់", type: "text", half: true },
      { name: "start_time", label: "ម៉ោងចាប់ផ្តើម", type: "time", default: "08:00", half: true },
      { name: "end_time", label: "ម៉ោងបញ្ចប់", type: "time", default: "09:00", half: true },
      { name: "capacity", label: "សិស្សអតិបរមា", type: "number", default: 20, half: true },
      { name: "schedule", label: "កំណត់ចំណាំកាលវិភាគ", type: "text", half: true },
      { name: "start_date", label: "ថ្ងៃចូលរៀន", type: "date", default: today, half: true },
      { name: "end_date", label: "ថ្ងៃបញ្ចប់", type: "date", half: true },
      { name: "status", label: "ស្ថានភាព", type: "select", options: "classStatus", default: "RUNNING", half: true },
      { name: "open_enroll", label: "អាចចុះឈ្មោះសិស្សថ្មី", type: "select", options: "yesno", default: "true", half: true },
    ],
  },

  invoices: {
    key: "invoices", table: "invoices", module: "finance", title: "វិក្កយបត្រ", titleEn: "Invoices",
    from: `invoices t JOIN students s ON s.id=t.student_id
      LEFT JOIN LATERAL (SELECT COALESCE(SUM(amount),0) AS paid FROM payments p WHERE p.invoice_id=t.id) pp ON TRUE`,
    select: `t.*, s.name_kh AS student_name, s.code AS student_code, pp.paid, GREATEST(t.amount-t.discount-pp.paid,0) AS balance,
      CASE WHEN t.cancelled THEN 'CANCELLED' WHEN pp.paid >= t.amount-t.discount THEN 'PAID' WHEN pp.paid > 0 THEN 'PARTIAL' ELSE 'UNPAID' END AS pay_status`,
    search: ["t.number", "s.name_kh", "s.name_en", "s.code", "t.description"],
    orderBy: "t.id DESC",
    detail: "/invoices/",
    filters: [{
      name: "pay", label: "ស្ថានភាពបង់ប្រាក់", options: "invoiceStatus",
      column: "(CASE WHEN t.cancelled THEN 'CANCELLED' WHEN pp.paid >= t.amount-t.discount THEN 'PAID' WHEN pp.paid > 0 THEN 'PARTIAL' ELSE 'UNPAID' END)",
    }],
    columns: [
      { key: "number", label: "លេខវិក្កយបត្រ", link: true },
      { key: "student_name", label: "សិស្ស" },
      { key: "description", label: "បរិយាយ" },
      { key: "amount", label: "ទឹកប្រាក់", fmt: "money" },
      { key: "discount", label: "បញ្ចុះ", fmt: "money" },
      { key: "paid", label: "បានបង់", fmt: "money" },
      { key: "balance", label: "នៅជំពាក់", fmt: "money" },
      { key: "due_date", label: "ថ្ងៃកំណត់", fmt: "date" },
      { key: "pay_status", label: "ស្ថានភាព", fmt: "badge", options: "invoiceStatus" },
    ],
    fields: [
      { name: "number", label: "លេខវិក្កយបត្រ (ទុកទទេ = ស្វ័យប្រវត្តិ)", type: "text", auto: "invoice", half: true },
      { name: "student_id", label: "សិស្ស", type: "select", ref: { table: "students", label: "code || ' · ' || name_kh", where: "status='ACTIVE'" }, required: true, half: true },
      { name: "description", label: "បរិយាយ (ឧ. ថ្លៃសិក្សាវគ្គ...)", type: "text", required: true },
      { name: "kind", label: "ប្រភេទ", type: "select", options: "incomeCategory", default: "TUITION", half: true },
      { name: "class_id", label: "ថ្នាក់ (ស្រេចចិត្ត)", type: "select", ref: { table: "classes", label: "name" }, half: true },
      { name: "amount", label: "ទឹកប្រាក់ ($)", type: "number", required: true, half: true },
      { name: "discount", label: "បញ្ចុះតម្លៃ ($)", type: "number", default: 0, half: true },
      { name: "created_at", label: "ថ្ងៃចេញ", type: "date", default: today, half: true },
      { name: "due_date", label: "ថ្ងៃកំណត់បង់", type: "date", half: true },
    ],
  },

  expenses: {
    key: "expenses", table: "expenses", module: "finance", title: "ចំណាយ", titleEn: "Expenses",
    from: "expenses t", select: "t.*",
    search: ["t.description"],
    orderBy: "t.expense_date DESC, t.id DESC",
    filters: [
      { name: "category", label: "ប្រភេទ", column: "t.category", options: "expenseCategory" },
      { name: "method", label: "មធ្យោបាយ", column: "t.method", options: "method" },
    ],
    columns: [
      { key: "expense_date", label: "កាលបរិច្ឆេទ", fmt: "date" },
      { key: "category", label: "ប្រភេទ", fmt: "badge", options: "expenseCategory" },
      { key: "supplier", label: "អ្នកផ្គត់ផ្គង់" },
      { key: "description", label: "បរិយាយ" },
      { key: "method", label: "មធ្យោបាយ", fmt: "badge", options: "method" },
      { key: "amount", label: "ទឹកប្រាក់", fmt: "money" },
    ],
    fields: [
      { name: "expense_date", label: "កាលបរិច្ឆេទ", type: "date", default: today, half: true },
      { name: "category", label: "ប្រភេទ", type: "select", options: "expenseCategory", default: "OTHER", half: true },
      { name: "description", label: "បរិយាយ", type: "text", required: true },
      { name: "amount", label: "ទឹកប្រាក់ ($)", type: "number", required: true, half: true },
      { name: "method", label: "មធ្យោបាយ", type: "select", options: "method", default: "CASH", half: true },
      { name: "supplier", label: "អ្នកផ្គត់ផ្គង់", type: "text", half: true },
    ],
  },

  incomes: {
    key: "incomes", table: "incomes", module: "finance", title: "ចំណូលផ្សេងៗ", titleEn: "Other income",
    from: "incomes t LEFT JOIN students s ON s.id=t.student_id", select: "t.*, s.name_kh AS student_name",
    search: ["t.description", "s.name_kh"],
    orderBy: "t.income_date DESC, t.id DESC",
    filters: [{ name: "category", label: "ប្រភេទ", column: "t.category", options: "incomeCategory" }],
    columns: [
      { key: "income_date", label: "កាលបរិច្ឆេទ", fmt: "date" },
      { key: "category", label: "ប្រភេទ", fmt: "badge", options: "incomeCategory" },
      { key: "description", label: "បរិយាយ" },
      { key: "student_name", label: "សិស្ស" },
      { key: "method", label: "មធ្យោបាយ", fmt: "badge", options: "method" },
      { key: "amount", label: "ទឹកប្រាក់", fmt: "money" },
    ],
    fields: [
      { name: "income_date", label: "កាលបរិច្ឆេទ", type: "date", default: today, half: true },
      { name: "category", label: "ប្រភេទ", type: "select", options: "incomeCategory", default: "BOOK", half: true },
      { name: "description", label: "បរិយាយ", type: "text", required: true },
      { name: "amount", label: "ទឹកប្រាក់ ($)", type: "number", required: true, half: true },
      { name: "method", label: "មធ្យោបាយ", type: "select", options: "method", default: "CASH", half: true },
      { name: "student_id", label: "សិស្ស (ស្រេចចិត្ត)", type: "select", ref: { table: "students", label: "code || ' · ' || name_kh" }, half: true },
    ],
  },

  certificates: {
    key: "certificates", table: "certificates", module: "student", title: "សញ្ញាបត្រ / បណ្ណសរសើរ ដែលបានចេញ", titleEn: "Certificates",
    from: "certificates t LEFT JOIN students s ON s.id=t.student_id", select: "t.*, s.name_kh AS student_name, s.code AS student_code",
    search: ["t.number", "s.name_kh", "s.code", "t.course"],
    orderBy: "t.id DESC",
    filters: [
      { name: "kind", label: "ប្រភេទ", column: "t.kind", options: "certKind" },
      { name: "status", label: "ស្ថានភាព", column: "t.status", options: "certStatus" },
    ],
    columns: [
      { key: "number", label: "លេខ" },
      { key: "kind", label: "ប្រភេទ", fmt: "badge", options: "certKind" },
      { key: "student_name", label: "សិស្ស" },
      { key: "course", label: "វគ្គសិក្សា" },
      { key: "grade", label: "និទ្ទេស" },
      { key: "issued_at", label: "ថ្ងៃចេញ", fmt: "date" },
      { key: "status", label: "ស្ថានភាព", fmt: "badge", options: "certStatus" },
    ],
    fields: [
      { name: "number", label: "លេខ", type: "text", required: true, half: true },
      { name: "kind", label: "ប្រភេទ", type: "select", options: "certKind", default: "COMPLETION", half: true },
      { name: "student_id", label: "សិស្ស", type: "select", ref: { table: "students", label: "code || ' · ' || name_kh" }, required: true, half: true },
      { name: "course", label: "វគ្គសិក្សា", type: "text", half: true },
      { name: "title", label: "ចំណងជើង / ហេតុផល", type: "text", half: true },
      { name: "grade", label: "និទ្ទេស", type: "text", half: true },
      { name: "issued_at", label: "ថ្ងៃចេញ", type: "date", default: today, half: true },
      { name: "status", label: "ស្ថានភាព", type: "select", options: "certStatus", default: "VALID", half: true },
    ],
  },

  exams: {
    key: "exams", table: "exams", module: "exam", title: "ការប្រឡង", titleEn: "Exams",
    from: "exams t JOIN classes c ON c.id=t.class_id",
    select: `t.*, c.name AS class_name,
      (SELECT COUNT(*) FROM exam_results r WHERE r.exam_id=t.id AND r.score IS NOT NULL) AS scored,
      (SELECT ROUND(AVG(r.score),1) FROM exam_results r WHERE r.exam_id=t.id) AS avg_score`,
    search: ["t.name", "c.name"],
    orderBy: "t.exam_date DESC NULLS LAST, t.id DESC",
    detail: "/exams/",
    filters: [{ name: "type", label: "ប្រភេទ", column: "t.exam_type", options: "examType" }],
    columns: [
      { key: "name", label: "ការប្រឡង", link: true },
      { key: "class_name", label: "ថ្នាក់" },
      { key: "exam_type", label: "ប្រភេទ", fmt: "badge", options: "examType" },
      { key: "exam_date", label: "កាលបរិច្ឆេទ", fmt: "date" },
      { key: "max_score", label: "ពិន្ទុពេញ" },
      { key: "scored", label: "បានដាក់ពិន្ទុ" },
      { key: "avg_score", label: "មធ្យមភាគ" },
    ],
    fields: [
      { name: "name", label: "ឈ្មោះការប្រឡង", type: "text", required: true, half: true },
      { name: "class_id", label: "ថ្នាក់", type: "select", ref: { table: "classes", label: "name", where: "status<>'DONE'" }, required: true, half: true },
      { name: "exam_type", label: "ប្រភេទ", type: "select", options: "examType", default: "MIDTERM", half: true },
      { name: "exam_date", label: "កាលបរិច្ឆេទ", type: "date", default: today, half: true },
      { name: "max_score", label: "ពិន្ទុពេញ", type: "number", default: 100, half: true },
    ],
  },

  staff: {
    key: "staff", table: "staff", module: "admin", title: "បុគ្គលិក", titleEn: "Staff",
    codePrefix: () => "STF-",
    from: "staff t", select: "t.*",
    search: ["t.code", "t.name", "t.position", "t.phone"],
    orderBy: "t.code",
    columns: [
      { key: "code", label: "កូដ" },
      { key: "name", label: "ឈ្មោះ" },
      { key: "gender", label: "ភេទ", fmt: "badge", options: "gender" },
      { key: "position", label: "តួនាទី" },
      { key: "phone", label: "ទូរស័ព្ទ" },
      { key: "salary", label: "ប្រាក់ខែ", fmt: "money" },
      { key: "status", label: "ស្ថានភាព", fmt: "badge", options: "activeStatus" },
    ],
    fields: [
      { name: "code", label: "កូដ (ទុកទទេ = ស្វ័យប្រវត្តិ)", type: "text", auto: "code", half: true },
      { name: "name", label: "ឈ្មោះ", type: "text", required: true, half: true },
      { name: "gender", label: "ភេទ", type: "select", options: "gender", default: "M", half: true },
      { name: "position", label: "តួនាទី", type: "text", half: true },
      { name: "phone", label: "ទូរស័ព្ទ", type: "text", half: true },
      { name: "salary", label: "ប្រាក់ខែ ($)", type: "number", default: 0, half: true },
      { name: "hired_at", label: "ថ្ងៃចូលធ្វើការ", type: "date", default: today, half: true },
      { name: "status", label: "ស្ថានភាព", type: "select", options: "activeStatus", default: "ACTIVE", half: true },
    ],
  },

  notices: {
    key: "notices", table: "notices", module: "admin", title: "សេចក្តីជូនដំណឹង", titleEn: "Notices",
    from: "notices t", select: "t.*",
    search: ["t.title", "t.body"],
    orderBy: "t.notice_date DESC, t.id DESC",
    columns: [
      { key: "notice_date", label: "កាលបរិច្ឆេទ", fmt: "date" },
      { key: "title", label: "ចំណងជើង" },
      { key: "body", label: "ខ្លឹមសារ" },
    ],
    fields: [
      { name: "title", label: "ចំណងជើង", type: "text", required: true, half: true },
      { name: "notice_date", label: "កាលបរិច្ឆេទ", type: "date", default: today, half: true },
      { name: "body", label: "ខ្លឹមសារ", type: "textarea" },
    ],
  },

  books: {
    key: "books", table: "books", module: "finance", title: "សៀវភៅ", titleEn: "Books",
    from: "books t LEFT JOIN courses co ON co.id=t.course_id",
    select: "t.*, co.name AS course_name, (SELECT COALESCE(SUM(qty),0) FROM book_sales b WHERE b.book_id=t.id)::int AS sold",
    search: ["t.code", "t.title"],
    orderBy: "t.code",
    columns: [
      { key: "code", label: "កូដ" }, { key: "title", label: "ចំណងជើង" }, { key: "course_name", label: "វគ្គ" },
      { key: "price", label: "តម្លៃលក់", fmt: "money" }, { key: "cost", label: "ថ្លៃដើម", fmt: "money" },
      { key: "stock", label: "ស្តុក" }, { key: "sold", label: "លក់សរុប" }, { key: "status", label: "ស្ថានភាព", fmt: "badge", options: "activeStatus" },
    ],
    fields: [
      { name: "code", label: "កូដសៀវភៅ", type: "text", required: true, half: true },
      { name: "title", label: "ចំណងជើង", type: "text", required: true, half: true },
      { name: "course_id", label: "វគ្គសិក្សា", type: "select", ref: { table: "courses", label: "name" }, half: true },
      { name: "price", label: "តម្លៃលក់ ($)", type: "number", default: 0, half: true },
      { name: "cost", label: "ថ្លៃដើម ($)", type: "number", default: 0, half: true },
      { name: "stock", label: "ស្តុកដំបូង", type: "number", default: 0, half: true },
      { name: "status", label: "ស្ថានភាព", type: "select", options: "activeStatus", default: "ACTIVE", half: true },
    ],
  },

  users: {
    key: "users", table: "users", module: "admin", title: "អ្នកប្រើប្រាស់", titleEn: "Users", adminOnly: true,
    from: "users t", select: `t.id, t.name, t.email, t.role, t.active, t.created_at, t.last_login_at, COALESCE(t.login_count,0) AS login_count,
      (SELECT COUNT(*) FROM activity_logs a WHERE a.user_id=t.id)::int AS actions,
      (SELECT COUNT(*) FROM activity_logs a WHERE a.user_id=t.id AND a.at > NOW() - interval '30 days')::int AS actions30`,
    search: ["t.name", "t.email"],
    orderBy: "t.id",
    columns: [
      { key: "name", label: "ឈ្មោះ" },
      { key: "email", label: "អ៊ីមែល" },
      { key: "role", label: "តួនាទី", fmt: "badge", options: "role" },
      { key: "active", label: "ស្ថានភាព", fmt: "badge", options: "yesno" },
      { key: "last_login_at", label: "ចូលចុងក្រោយ", fmt: "datetime" },
      { key: "login_count", label: "ចំនួនដងចូល" },
      { key: "actions30", label: "សកម្មភាព ៣០ថ្ងៃ" },
      { key: "actions", label: "សកម្មភាពសរុប" },
    ],
    fields: [
      { name: "name", label: "ឈ្មោះ", type: "text", required: true, half: true },
      { name: "email", label: "អ៊ីមែល (សម្រាប់ចូលប្រព័ន្ធ)", type: "email", required: true, half: true },
      { name: "role", label: "តួនាទី", type: "select", options: "role", default: "STAFF", half: true },
      { name: "active", label: "សកម្ម (អាចចូលប្រព័ន្ធ)", type: "select", options: "yesno", default: "true", half: true },
      { name: "password", label: "ពាក្យសម្ងាត់ (ទុកទទេ = មិនប្តូរ)", type: "password", half: true },
    ],
  },

  campaigns: {
    key: "campaigns", table: "campaigns", module: "marketing", title: "យុទ្ធនាការផ្សព្វផ្សាយ", titleEn: "Campaigns",
    from: "campaigns t",
    select: `t.*, (SELECT COUNT(*) FROM leads l WHERE l.campaign_id=t.id) AS lead_count,
      (SELECT COUNT(*) FROM leads l WHERE l.campaign_id=t.id AND l.status='ENROLLED') AS enrolled_count`,
    search: ["t.name", "t.note"],
    orderBy: "t.start_date DESC NULLS LAST",
    columns: [
      { key: "name", label: "យុទ្ធនាការ" },
      { key: "channel", label: "បណ្តាញ", fmt: "badge", options: "campaignChannel" },
      { key: "budget", label: "ថវិកា", fmt: "money" },
      { key: "start_date", label: "ចាប់ផ្តើម", fmt: "date" },
      { key: "end_date", label: "បញ្ចប់", fmt: "date" },
      { key: "lead_count", label: "Leads" },
      { key: "enrolled_count", label: "បានចុះឈ្មោះ" },
      { key: "status", label: "ស្ថានភាព", fmt: "badge", options: "campaignStatus" },
    ],
    fields: [
      { name: "name", label: "ឈ្មោះយុទ្ធនាការ", type: "text", required: true },
      { name: "channel", label: "បណ្តាញ", type: "select", options: "campaignChannel", default: "FACEBOOK", half: true },
      { name: "budget", label: "ថវិកា ($)", type: "number", default: 0, half: true },
      { name: "start_date", label: "ថ្ងៃចាប់ផ្តើម", type: "date", default: today, half: true },
      { name: "end_date", label: "ថ្ងៃបញ្ចប់", type: "date", half: true },
      { name: "status", label: "ស្ថានភាព", type: "select", options: "campaignStatus", default: "ACTIVE", half: true },
      { name: "note", label: "កំណត់ចំណាំ", type: "textarea" },
    ],
  },

  leads: {
    key: "leads", table: "leads", module: "marketing", title: "អ្នកចាប់អារម្មណ៍ (Leads)", titleEn: "Leads",
    from: "leads t LEFT JOIN courses co ON co.id=t.course_id LEFT JOIN campaigns ca ON ca.id=t.campaign_id",
    select: "t.*, co.name AS course_name, ca.name AS campaign_name",
    search: ["t.name", "t.phone", "t.note"],
    orderBy: "t.id DESC",
    filters: [
      { name: "status", label: "ស្ថានភាព", column: "t.status", options: "leadStatus" },
      { name: "source", label: "ប្រភព", column: "t.source", options: "leadSource" },
    ],
    columns: [
      { key: "name", label: "ឈ្មោះ" },
      { key: "phone", label: "ទូរស័ព្ទ" },
      { key: "source", label: "ប្រភព", fmt: "badge", options: "leadSource" },
      { key: "course_name", label: "វគ្គចាប់អារម្មណ៍" },
      { key: "follow_up", label: "តាមដាននៅ", fmt: "date" },
      { key: "status", label: "ស្ថានភាព", fmt: "badge", options: "leadStatus" },
    ],
    fields: [
      { name: "name", label: "ឈ្មោះ", type: "text", required: true, half: true },
      { name: "phone", label: "ទូរស័ព្ទ", type: "text", half: true },
      { name: "source", label: "ប្រភព", type: "select", options: "leadSource", default: "FACEBOOK", half: true },
      { name: "course_id", label: "វគ្គចាប់អារម្មណ៍", type: "select", ref: { table: "courses", label: "name" }, half: true },
      { name: "campaign_id", label: "យុទ្ធនាការ", type: "select", ref: { table: "campaigns", label: "name" }, half: true },
      { name: "status", label: "ស្ថានភាព", type: "select", options: "leadStatus", default: "NEW", half: true },
      { name: "follow_up", label: "ថ្ងៃតាមដាន", type: "date", half: true },
      { name: "created_at", label: "ថ្ងៃទទួល", type: "date", default: today, half: true },
      { name: "note", label: "កំណត់ចំណាំ", type: "textarea" },
    ],
  },
};

export { optionList };
