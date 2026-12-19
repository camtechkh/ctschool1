// Creates the tables, and fills sample data the first time (when there are no users).
// Runs automatically on every Vercel build ("npm run build"), or by hand: npm run db:setup
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env / .env.local for local runs (Vercel injects env vars itself)
for (const f of [".env.local", ".env"]) {
  const p = path.join(__dirname, "..", f);
  if (fs.existsSync(p)) {
    for (const line of fs.readFileSync(p, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  }
}

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.warn("⚠ DATABASE_URL is not set — skipping database setup.");
  process.exit(0);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
console.log("✓ Tables ready");


// ---------- Fill new v1.1 fields on existing rows ----------
async function fixups() {
  const cls = await client.query("SELECT id, schedule FROM classes WHERE COALESCE(start_time,'')=''");
  for (const c of cls.rows) {
    const m = (c.schedule || "").match(/(Mon-Fri|Sat-Sun)\s+(\d\d:\d\d)\s*[–-]\s*(\d\d:\d\d)/);
    if (m) await client.query("UPDATE classes SET days=$1, start_time=$2, end_time=$3 WHERE id=$4", [m[1] === "Sat-Sun" ? "Sat,Sun" : "Mon,Tue,Wed,Thu,Fri", m[2], m[3], c.id]);
  }
  await client.query("UPDATE classes SET code = 'CLS-' || EXTRACT(YEAR FROM COALESCE(start_date, CURRENT_DATE))::int || '-' || LPAD(id::text, 3, '0') WHERE code IS NULL");
  await client.query("UPDATE payments SET receipt_no = 'PMT-' || to_char(paid_at, 'YYYYMM') || '-' || LPAD(id::text, 4, '0') WHERE receipt_no IS NULL");
  await client.query("UPDATE invoices i SET class_id = e.class_id FROM enrollments e WHERE i.class_id IS NULL AND e.student_id=i.student_id AND i.kind='TUITION'");
  await client.query("UPDATE expenses SET category='SALARY_STAFF' WHERE category='SALARY'");
}

const { rows } = await client.query("SELECT COUNT(*)::int AS n FROM users");
if (rows[0].n > 0) {
  await fixups();
  console.log("✓ Data already exists — no seeding (new fields updated)");
  await client.end();
  process.exit(0);
}

// ---------- Sample data ----------
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const today = new Date();
const d = (offsetDays) => {
  const x = new Date(today);
  x.setDate(x.getDate() + offsetDays);
  return x.toISOString().slice(0, 10);
};
const q = (sql, params) => client.query(sql, params);

await q("BEGIN");

await q(
  `UPDATE settings SET school_name=$1, school_name_en=$2, address=$3, phone=$4, email=$5 WHERE id=1`,
  ["សាលាគំរូ ខេមធិច", "Camtech Model School", "ភ្នំពេញ, កម្ពុជា", "096 43 88 547", "info@example.com"]
);

const adminEmail = process.env.ADMIN_EMAIL || "admin@example.com";
const adminPass = process.env.ADMIN_PASSWORD || "admin123";
await q(`INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,'ADMIN')`, [
  "អ្នកគ្រប់គ្រងកំពូល",
  adminEmail,
  bcrypt.hashSync(adminPass, 10),
]);

// Courses (pattern from TCC: code, hours, fee)
const courses = [
  ["002", "ជំនាញ កុំព្យូទ័ររដ្ឋបាលកម្រិតដំបូង", "Typing Khmer/English, Windows, MS Word, Excel, PowerPoint, Internet/E-mail, Printing", 60, 60],
  ["003", "ជំនាញ កុំព្យូទ័ររដ្ឋបាល និងគ្រប់គ្រងទិន្នន័យ", "Word / PowerPoint / Excel Advanced, Google Sheets, Forms, Docs", 90, 120],
  ["004", "ជំនាញ ក្រាហ្វិកឌីហ្សាញ", "Adobe Photoshop, Adobe Illustrator", 60, 180],
  ["ENG01", "ភាសាអង់គ្លេស", "កម្រិតដំបូង · កម្រិតមធ្យម · កម្រិតខ្ពស់", 90, 210],
  ["001", "ជំនាញ វាយអត្ថបទ (សម្រាប់ក្មេងៗ)", "Typing English/Khmer, Windows, Internet", 30, 25],
];
const courseIds = [];
for (const c of courses) {
  const r = await q(`INSERT INTO courses (code,name,description,hours,fee) VALUES ($1,$2,$3,$4,$5) RETURNING id`, c);
  courseIds.push(r.rows[0].id);
}

const teachers = [
  ["TCH-001", "សុខ វិចិត្រ", "M", "012 345 678", "កុំព្យូទ័ររដ្ឋបាល", 450],
  ["TCH-002", "ចាន់ សុភា", "F", "010 222 333", "ភាសាអង់គ្លេស", 500],
  ["TCH-003", "លី ដារ៉ា", "M", "097 888 111", "ក្រាហ្វិកឌីហ្សាញ", 480],
  ["TCH-004", "ហេង ស្រីនាង", "F", "088 456 789", "ភាសាអង់គ្លេស", 420],
];
const teacherIds = [];
for (const t of teachers) {
  const r = await q(
    `INSERT INTO teachers (code,name,gender,phone,subject,salary,hired_at) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [...t, d(-400)]
  );
  teacherIds.push(r.rows[0].id);
}

for (const s of [
  ["STF-001", "កែវ សុវណ្ណ", "M", "បេឡាករ", "015 111 222", 300],
  ["STF-002", "ម៉ៅ ចន្ធូ", "F", "រដ្ឋបាល / ចុះឈ្មោះ", "016 333 444", 280],
  ["STF-003", "សាន់ ពិសិដ្ឋ", "M", "IT Support", "017 555 666", 320],
]) {
  await q(`INSERT INTO staff (code,name,gender,position,phone,salary,hired_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [...s, d(-300)]);
}

// Classes — name pattern like TCC: Course_Days_Time
const classes = [
  ["Basic Office_Mon-Fri_08:00 AM–09:00 AM", 0, 0, "Mon-Fri 08:00–09:00", "Lab 1", "RUNNING"],
  ["Advance Office_Mon-Fri_05:30 PM–06:30 PM", 1, 0, "Mon-Fri 17:30–18:30", "Lab 2", "RUNNING"],
  ["Design_Mon-Fri_05:30 PM–07:30 PM", 2, 2, "Mon-Fri 17:30–19:30", "Lab 3", "RUNNING"],
  ["English_Mon-Fri_04:00 PM–05:00 PM", 3, 1, "Mon-Fri 16:00–17:00", "Room A", "RUNNING"],
  ["English_Sat-Sun_08:00 AM–10:00 AM", 3, 3, "Sat-Sun 08:00–10:00", "Room B", "RUNNING"],
  ["Basic Office_Sat-Sun_01:00 PM–03:00 PM", 0, 0, "Sat-Sun 13:00–15:00", "Lab 1", "UPCOMING"],
];
const classIds = [];
for (const c of classes) {
  const running = c[5] === "RUNNING";
  const r = await q(
    `INSERT INTO classes (name,course_id,teacher_id,schedule,room,start_date,end_date,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [c[0], courseIds[c[1]], teacherIds[c[2]], c[3], c[4], running ? d(-30) : d(7), running ? d(60) : d(97), c[5]]
  );
  classIds.push({ id: r.rows[0].id, course: c[1], running });
}

// Students — invented sample names
const first = ["សុខ", "ចាន់", "លី", "ហេង", "គឹម", "សេង", "ម៉ម", "ស៊ុន", "ឡុង", "ពៅ", "នួន", "អ៊ុំ"];
const last = ["ដារ៉ា", "សុភា", "វិសាល", "ស្រីមុំ", "រតនា", "បុប្ផា", "សុវណ្ណ", "ពិសី", "មករា", "ច័ន្ទថា", "រស្មី", "សំណាង", "លក្ខិណា", "វណ្ណៈ"];
const latin = { "សុខ": "Sok", "ចាន់": "Chan", "លី": "Ly", "ហេង": "Heng", "គឹម": "Kim", "សេង": "Seng", "ម៉ម": "Mom", "ស៊ុន": "Sun", "ឡុង": "Long", "ពៅ": "Pov", "នួន": "Nuon", "អ៊ុំ": "Um",
  "ដារ៉ា": "Dara", "សុភា": "Sophea", "វិសាល": "Visal", "ស្រីមុំ": "Sreymom", "រតនា": "Ratana", "បុប្ផា": "Bopha", "សុវណ្ណ": "Sovann", "ពិសី": "Pisey", "មករា": "Makara", "ច័ន្ទថា": "Chantha", "រស្មី": "Reaksmey", "សំណាង": "Samnang", "លក្ខិណា": "Leakhena", "វណ្ណៈ": "Vannak" };
const femaleNames = new Set(["សុភា", "ស្រីមុំ", "បុប្ផា", "ពិសី", "ច័ន្ទថា", "រស្មី", "លក្ខិណា"]);
const places = ["ទួលពង្រ ភ្នំពេញ", "ស្ទឹងមានជ័យ", "ចំការដូង", "ខណ្ឌដង្កោ", "ព្រែកថ្លឹង", "ទឹកថ្លា", "ទួលគោក", "សែនសុខ"];
const year = today.getFullYear();
const studentIds = [];
for (let i = 1; i <= 36; i++) {
  const f = pick(first), l = pick(last);
  const reg = -Math.floor(rnd() * 75);
  const r = await q(
    `INSERT INTO students (code,name_kh,name_en,gender,dob,phone,address,parent_name,parent_phone,status,registered_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
    [
      `STD-${year}-${String(i).padStart(4, "0")}`,
      `${f} ${l}`,
      `${latin[f]} ${latin[l]}`,
      femaleNames.has(l) ? "F" : "M",
      d(-365 * (12 + Math.floor(rnd() * 12)) - Math.floor(rnd() * 300)),
      `0${pick(["12", "15", "17", "70", "77", "85", "86", "93", "96", "97"])} ${100 + Math.floor(rnd() * 899)} ${100 + Math.floor(rnd() * 899)}`,
      pick(places),
      `${pick(first)} ${pick(last)}`,
      `0${pick(["11", "12", "16", "89", "92", "98"])} ${100 + Math.floor(rnd() * 899)} ${100 + Math.floor(rnd() * 899)}`,
      i > 33 ? pick(["GRADUATED", "SUSPENDED"]) : "ACTIVE",
      d(reg),
    ]
  );
  studentIds.push({ id: r.rows[0].id, reg });
}

// Enrollments + invoices + payments
let invNo = 1;
const ym = `${year}${String(today.getMonth() + 1).padStart(2, "0")}`;
const enrolledByClass = new Map();
for (const s of studentIds) {
  const cls = pick(classIds.filter((c) => c.running));
  await q(`INSERT INTO enrollments (student_id,class_id,enrolled_at) VALUES ($1,$2,$3)`, [s.id, cls.id, d(s.reg)]);
  if (!enrolledByClass.has(cls.id)) enrolledByClass.set(cls.id, []);
  enrolledByClass.get(cls.id).push(s.id);

  const fee = courses[cls.course][4];
  const disc = rnd() < 0.2 ? 5 : 0;
  const inv = await q(
    `INSERT INTO invoices (number,student_id,description,amount,discount,due_date,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [`INV-${ym}-${String(invNo++).padStart(4, "0")}`, s.id, courses[cls.course][1], fee, disc, d(s.reg + 14), d(s.reg)]
  );
  const roll = rnd();
  const total = fee - disc;
  if (roll < 0.65) {
    await q(`INSERT INTO payments (invoice_id,amount,method,paid_at) VALUES ($1,$2,$3,$4)`, [inv.rows[0].id, total, pick(["CASH", "ABA", "ABA"]), d(s.reg)]);
  } else if (roll < 0.9) {
    await q(`INSERT INTO payments (invoice_id,amount,method,paid_at) VALUES ($1,$2,$3,$4)`, [inv.rows[0].id, Math.round(total / 2), pick(["CASH", "ABA"]), d(s.reg)]);
  }
}

// Attendance for the last 10 days (weekdays) of running classes
for (const [classId, ids] of enrolledByClass) {
  for (let back = 10; back >= 0; back--) {
    const day = new Date(today);
    day.setDate(day.getDate() - back);
    if (day.getDay() === 0 || day.getDay() === 6) continue;
    for (const sid of ids) {
      const r = rnd();
      await q(`INSERT INTO attendance (class_id,student_id,att_date,status) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [
        classId, sid, day.toISOString().slice(0, 10), r < 0.85 ? "P" : r < 0.92 ? "L" : r < 0.96 ? "E" : "A",
      ]);
    }
  }
}

// Exams + results
for (const [classId, ids] of enrolledByClass) {
  const ex = await q(`INSERT INTO exams (name,class_id,exam_type,exam_date,max_score) VALUES ($1,$2,'MIDTERM',$3,100) RETURNING id`, [
    "ប្រឡងពាក់កណ្តាលវគ្គ", classId, d(-5),
  ]);
  for (const sid of ids) {
    await q(`INSERT INTO exam_results (exam_id,student_id,score) VALUES ($1,$2,$3)`, [ex.rows[0].id, sid, 45 + Math.floor(rnd() * 55)]);
  }
  await q(`INSERT INTO exams (name,class_id,exam_type,exam_date,max_score) VALUES ($1,$2,'FINAL',$3,100)`, ["ប្រឡងបញ្ចប់វគ្គ", classId, d(25)]);
}

// Expenses
const expenseRows = [
  ["RENT", "ថ្លៃជួលអគារ", 350, "ABA"], ["UTILITY", "ថ្លៃភ្លើង", 86.5, "ABA"], ["UTILITY", "ថ្លៃទឹក", 12, "CASH"],
  ["UTILITY", "អ៊ីនធឺណិត", 45, "ABA"], ["SUPPLIES", "ក្រដាស និងទឹកថ្នាំ", 25.5, "CASH"], ["MARKETING", "Facebook Ads", 40, "ABA"],
  ["MAINTENANCE", "ជួសជុលកុំព្យូទ័រ", 30, "CASH"],
];
for (const [i, e] of expenseRows.entries()) {
  await q(`INSERT INTO expenses (expense_date,category,description,amount,method) VALUES ($1,$2,$3,$4,$5)`, [d(-i * 3), ...e]);
}

// Marketing
const camp1 = await q(`INSERT INTO campaigns (name,channel,budget,start_date,end_date,note) VALUES ($1,'FACEBOOK',80,$2,$3,$4) RETURNING id`, [
  "ចុះឈ្មោះចូលឆ្នាំថ្មី បញ្ចុះ 10%", d(-20), d(20), "Boost post + Messenger",
]);
await q(`INSERT INTO campaigns (name,channel,budget,start_date,end_date,status) VALUES ($1,'TELEGRAM',0,$2,$3,'ACTIVE')`, ["ចែករំលែកក្នុង Telegram Group", d(-10), d(30)]);
const leadRows = [
  ["វ៉ាន់ នីតា", "012 777 888", "FACEBOOK", 0, "NEW"], ["ឈឿន រដ្ឋា", "093 222 111", "TELEGRAM", 3, "CONTACTED"],
  ["ទេព សុធា", "086 555 444", "WALKIN", 1, "TRIAL"], ["ផល ម៉ានិត", "070 123 456", "REFERRAL", 2, "NEW"],
  ["អ៊ុក សុខា", "015 987 654", "FACEBOOK", 3, "LOST"], ["យឹម ពិសិដ្ឋ", "097 246 810", "TIKTOK", 0, "CONTACTED"],
];
for (const [i, l] of leadRows.entries()) {
  await q(`INSERT INTO leads (name,phone,source,course_id,campaign_id,status,follow_up,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [
    l[0], l[1], l[2], courseIds[l[3]], l[2] === "FACEBOOK" ? camp1.rows[0].id : null, l[4], d(i - 1), d(-i * 2),
  ]);
}

await q(`INSERT INTO notices (title,body,notice_date) VALUES ($1,$2,$3)`, ["ឈប់សម្រាកបុណ្យចូលឆ្នាំ", "សាលាឈប់សម្រាក ៣ ថ្ងៃ។", d(-1)]);

// other income + an issued certificate
await q(`INSERT INTO incomes (income_date,category,description,amount,method) VALUES ($1,'BOOK','លក់សៀវភៅ English Book 1',24,'CASH'),($2,'CERTIFICATE','ថ្លៃសញ្ញាបត្រ',6,'ABA')`, [d(-2), d(-6)]);
await q(`INSERT INTO books (code,title,course_id,price,cost,stock) VALUES ('BK-001','English Book 1',$1,12,7,30),('BK-002','Microsoft Office (ខ្មែរ)',$2,8,4,20)`, [courseIds[3], courseIds[0]]);
await q("COMMIT");
await fixups();
await q("UPDATE classes SET capacity = CASE WHEN days='Sat,Sun' THEN 20 ELSE 15 END");
console.log(`✓ Sample data created. Login: ${adminEmail}`);
await client.end();
