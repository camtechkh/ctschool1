-- School Management System schema (PostgreSQL / Neon)
-- Safe to run many times: every statement uses IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS settings (
  id            INT PRIMARY KEY DEFAULT 1,
  school_name   TEXT NOT NULL DEFAULT 'សាលាគំរូ',
  school_name_en TEXT NOT NULL DEFAULT 'Model School',
  address       TEXT DEFAULT '',
  phone         TEXT DEFAULT '',
  email         TEXT DEFAULT '',
  academic_year TEXT DEFAULT '2026-2027'
);

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'STAFF',      -- ADMIN | STAFF | TEACHER
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. Student Management
CREATE TABLE IF NOT EXISTS students (
  id            SERIAL PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,
  name_kh       TEXT NOT NULL,
  name_en       TEXT DEFAULT '',
  gender        TEXT DEFAULT 'M',
  dob           DATE,
  phone         TEXT DEFAULT '',
  address       TEXT DEFAULT '',
  parent_name   TEXT DEFAULT '',
  parent_phone  TEXT DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'ACTIVE',     -- ACTIVE | GRADUATED | SUSPENDED | DROPPED
  registered_at DATE NOT NULL DEFAULT CURRENT_DATE,
  note          TEXT DEFAULT ''
);

-- 2. Teacher Management
CREATE TABLE IF NOT EXISTS teachers (
  id         SERIAL PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  gender     TEXT DEFAULT 'M',
  phone      TEXT DEFAULT '',
  email      TEXT DEFAULT '',
  subject    TEXT DEFAULT '',
  salary     NUMERIC(12,2) DEFAULT 0,
  status     TEXT NOT NULL DEFAULT 'ACTIVE',        -- ACTIVE | INACTIVE
  hired_at   DATE DEFAULT CURRENT_DATE
);

-- 7. Administration (staff)
CREATE TABLE IF NOT EXISTS staff (
  id         SERIAL PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  gender     TEXT DEFAULT 'M',
  position   TEXT DEFAULT '',
  phone      TEXT DEFAULT '',
  salary     NUMERIC(12,2) DEFAULT 0,
  status     TEXT NOT NULL DEFAULT 'ACTIVE',
  hired_at   DATE DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS notices (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  body        TEXT DEFAULT '',
  notice_date DATE NOT NULL DEFAULT CURRENT_DATE
);

-- 3. Academic Management
CREATE TABLE IF NOT EXISTS courses (
  id          SERIAL PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  description TEXT DEFAULT '',
  hours       INT DEFAULT 0,
  fee         NUMERIC(12,2) DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'ACTIVE'
);

CREATE TABLE IF NOT EXISTS classes (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  course_id   INT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  teacher_id  INT REFERENCES teachers(id) ON DELETE SET NULL,
  schedule    TEXT DEFAULT '',
  room        TEXT DEFAULT '',
  start_date  DATE,
  end_date    DATE,
  status      TEXT NOT NULL DEFAULT 'RUNNING'       -- UPCOMING | RUNNING | DONE
);

CREATE TABLE IF NOT EXISTS enrollments (
  id          SERIAL PRIMARY KEY,
  student_id  INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id    INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  enrolled_at DATE NOT NULL DEFAULT CURRENT_DATE,
  UNIQUE (student_id, class_id)
);

-- 5. Attendance
CREATE TABLE IF NOT EXISTS attendance (
  id          SERIAL PRIMARY KEY,
  class_id    INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  student_id  INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  att_date    DATE NOT NULL,
  status      TEXT NOT NULL DEFAULT 'P',            -- P present | A absent | L late | E excused
  UNIQUE (class_id, student_id, att_date)
);

-- 6. Examination
CREATE TABLE IF NOT EXISTS exams (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  class_id   INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  exam_type  TEXT NOT NULL DEFAULT 'MIDTERM',       -- QUIZ | MIDTERM | FINAL
  exam_date  DATE,
  max_score  INT NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS exam_results (
  id         SERIAL PRIMARY KEY,
  exam_id    INT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  score      NUMERIC(6,2),
  remark     TEXT DEFAULT '',
  UNIQUE (exam_id, student_id)
);

-- 4. Financial Management
CREATE TABLE IF NOT EXISTS invoices (
  id          SERIAL PRIMARY KEY,
  number      TEXT NOT NULL UNIQUE,
  student_id  INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  description TEXT DEFAULT '',
  amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount    NUMERIC(12,2) NOT NULL DEFAULT 0,
  due_date    DATE,
  created_at  DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS payments (
  id          SERIAL PRIMARY KEY,
  invoice_id  INT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount      NUMERIC(12,2) NOT NULL,
  method      TEXT NOT NULL DEFAULT 'CASH',         -- CASH | ABA | OTHER
  paid_at     DATE NOT NULL DEFAULT CURRENT_DATE,
  note        TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS expenses (
  id           SERIAL PRIMARY KEY,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category     TEXT NOT NULL DEFAULT 'OTHER',
  description  TEXT DEFAULT '',
  amount       NUMERIC(12,2) NOT NULL DEFAULT 0,
  method       TEXT NOT NULL DEFAULT 'CASH'
);

-- 8. Marketing & Enrollment
CREATE TABLE IF NOT EXISTS campaigns (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  channel     TEXT NOT NULL DEFAULT 'FACEBOOK',
  budget      NUMERIC(12,2) DEFAULT 0,
  start_date  DATE,
  end_date    DATE,
  status      TEXT NOT NULL DEFAULT 'ACTIVE',
  note        TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS leads (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  phone       TEXT DEFAULT '',
  source      TEXT NOT NULL DEFAULT 'FACEBOOK',     -- FACEBOOK | TELEGRAM | WALKIN | REFERRAL | TIKTOK
  course_id   INT REFERENCES courses(id) ON DELETE SET NULL,
  campaign_id INT REFERENCES campaigns(id) ON DELETE SET NULL,
  status      TEXT NOT NULL DEFAULT 'NEW',          -- NEW | CONTACTED | TRIAL | ENROLLED | LOST
  follow_up   DATE,
  note        TEXT DEFAULT '',
  created_at  DATE NOT NULL DEFAULT CURRENT_DATE
);

INSERT INTO settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- =====================================================================
-- v1.1 additions (safe to run on an existing database)
-- =====================================================================
ALTER TABLE settings ADD COLUMN IF NOT EXISTS logo TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS telegram_bot_token TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS telegram_bot_username TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS telegram_secret TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS signer_name TEXT DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS signer_title TEXT DEFAULT 'នាយកសាលា';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS notify_absent BOOLEAN DEFAULT TRUE;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS notify_payment BOOLEAN DEFAULT TRUE;

ALTER TABLE students ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE students ADD COLUMN IF NOT EXISTS photo TEXT DEFAULT '';
ALTER TABLE students ADD COLUMN IF NOT EXISTS telegram_chat_id TEXT DEFAULT '';
ALTER TABLE students ADD COLUMN IF NOT EXISTS telegram_name TEXT DEFAULT '';

ALTER TABLE teachers ADD COLUMN IF NOT EXISTS salary_type TEXT DEFAULT 'FIXED';
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS telegram_chat_id TEXT DEFAULT '';

ALTER TABLE classes ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS capacity INT DEFAULT 20;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS days TEXT DEFAULT 'Mon,Tue,Wed,Thu,Fri';
ALTER TABLE classes ADD COLUMN IF NOT EXISTS start_time TEXT DEFAULT '';
ALTER TABLE classes ADD COLUMN IF NOT EXISTS end_time TEXT DEFAULT '';
ALTER TABLE classes ADD COLUMN IF NOT EXISTS open_enroll BOOLEAN DEFAULT TRUE;
UPDATE classes SET code = 'CLS-' || EXTRACT(YEAR FROM COALESCE(start_date, CURRENT_DATE))::int || '-' || LPAD(id::text, 3, '0') WHERE code IS NULL;

ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'STUDYING';   -- STUDYING | COMPLETED | DROPPED | SUSPENDED
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS plan TEXT DEFAULT 'FULL';         -- FULL | PARTIAL | MONTHLY | FREE | UNPAID

ALTER TABLE invoices ADD COLUMN IF NOT EXISTS cancelled BOOLEAN DEFAULT FALSE;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS kind TEXT DEFAULT 'TUITION';         -- TUITION | MONTHLY | BOOK | CERTIFICATE | OTHER
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS class_id INT REFERENCES classes(id) ON DELETE SET NULL;

ALTER TABLE payments ADD COLUMN IF NOT EXISTS receipt_no TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
UPDATE payments SET receipt_no = 'PMT-' || to_char(paid_at, 'YYYYMM') || '-' || LPAD(id::text, 4, '0') WHERE receipt_no IS NULL;

ALTER TABLE expenses ADD COLUMN IF NOT EXISTS supplier TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS incomes (
  id          SERIAL PRIMARY KEY,
  income_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category    TEXT NOT NULL DEFAULT 'OTHER',      -- BOOK | CERTIFICATE | SPONSOR | OTHER
  description TEXT DEFAULT '',
  amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
  method      TEXT NOT NULL DEFAULT 'CASH',
  student_id  INT REFERENCES students(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS salary_payments (
  id          SERIAL PRIMARY KEY,
  person_type TEXT NOT NULL,                       -- TEACHER | STAFF
  person_id   INT NOT NULL,
  month       TEXT NOT NULL,                       -- YYYY-MM
  amount      NUMERIC(12,2) NOT NULL,
  expense_id  INT REFERENCES expenses(id) ON DELETE CASCADE,
  paid_at     DATE NOT NULL DEFAULT CURRENT_DATE,
  UNIQUE (person_type, person_id, month)
);

CREATE TABLE IF NOT EXISTS certificates (
  id          SERIAL PRIMARY KEY,
  number      TEXT NOT NULL UNIQUE,
  student_id  INT REFERENCES students(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL DEFAULT 'COMPLETION',  -- COMPLETION | APPRECIATION | IDCARD
  title       TEXT DEFAULT '',
  course      TEXT DEFAULT '',
  grade       TEXT DEFAULT '',
  issued_at   DATE NOT NULL DEFAULT CURRENT_DATE,
  status      TEXT NOT NULL DEFAULT 'VALID'        -- VALID | REVOKED
);

CREATE TABLE IF NOT EXISTS telegram_logs (
  id          SERIAL PRIMARY KEY,
  sent_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  student_id  INT REFERENCES students(id) ON DELETE SET NULL,
  chat_id     TEXT,
  kind        TEXT DEFAULT 'CUSTOM',               -- CUSTOM | ABSENT | PAYMENT | RESULT | CLASS
  message     TEXT,
  ok          BOOLEAN DEFAULT TRUE,
  error       TEXT DEFAULT ''
);

-- =====================================================================
-- v1.2 additions
-- =====================================================================
CREATE TABLE IF NOT EXISTS staff_attendance (
  id          SERIAL PRIMARY KEY,
  person_type TEXT NOT NULL,                        -- TEACHER | STAFF
  person_id   INT NOT NULL,
  att_date    DATE NOT NULL,
  status      TEXT NOT NULL DEFAULT 'P',            -- P | A | L | E
  UNIQUE (person_type, person_id, att_date)
);

CREATE TABLE IF NOT EXISTS books (
  id         SERIAL PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,
  title      TEXT NOT NULL,
  course_id  INT REFERENCES courses(id) ON DELETE SET NULL,
  price      NUMERIC(12,2) NOT NULL DEFAULT 0,
  cost       NUMERIC(12,2) NOT NULL DEFAULT 0,
  stock      INT NOT NULL DEFAULT 0,
  status     TEXT NOT NULL DEFAULT 'ACTIVE'
);

CREATE TABLE IF NOT EXISTS book_sales (
  id         SERIAL PRIMARY KEY,
  book_id    INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  student_id INT REFERENCES students(id) ON DELETE SET NULL,
  qty        INT NOT NULL DEFAULT 1,
  price      NUMERIC(12,2) NOT NULL,
  method     TEXT NOT NULL DEFAULT 'CASH',
  sale_date  DATE NOT NULL DEFAULT CURRENT_DATE,
  income_id  INT REFERENCES incomes(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS book_stock_in (
  id        SERIAL PRIMARY KEY,
  book_id   INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  qty       INT NOT NULL,
  cost      NUMERIC(12,2) NOT NULL DEFAULT 0,
  in_date   DATE NOT NULL DEFAULT CURRENT_DATE,
  expense_id INT REFERENCES expenses(id) ON DELETE SET NULL,
  note      TEXT DEFAULT ''
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS login_count INT DEFAULT 0;

CREATE TABLE IF NOT EXISTS activity_logs (
  id        SERIAL PRIMARY KEY,
  at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_id   INT REFERENCES users(id) ON DELETE SET NULL,
  user_name TEXT DEFAULT '',
  action    TEXT NOT NULL,
  detail    TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS activity_logs_at ON activity_logs (at DESC);
