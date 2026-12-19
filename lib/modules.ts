// The 8 modules from the organization chart, and the pages under each one (all TCC features included)
export type Role = "ADMIN" | "ACCOUNTANT" | "STAFF" | "TEACHER";
export type NavItem = { href: string; label: string; roles?: Role[] };
export type Module = { key: string; kh: string; en: string; icon: string; items: NavItem[] };

export const FINANCE_ROLES: Role[] = ["ADMIN", "ACCOUNTANT", "STAFF"];
const MONEY: Role[] = ["ADMIN", "ACCOUNTANT"];

export const MODULES: Module[] = [
  {
    key: "student", kh: "គ្រប់គ្រងសិស្ស", en: "Student Management", icon: "🎓",
    items: [
      { href: "/students", label: "បញ្ជីសិស្ស" },
      { href: "/students/new", label: "បន្ថែមសិស្សថ្មី", roles: FINANCE_ROLES },
      { href: "/cards", label: "កាតសិស្ស / បណ្ណសរសើរ" },
      { href: "/r/certificates", label: "សញ្ញាបត្រដែលបានចេញ" },
    ],
  },
  {
    key: "teacher", kh: "គ្រប់គ្រងគ្រូ", en: "Teacher Management", icon: "👩‍🏫",
    items: [
      { href: "/r/teachers", label: "គ្រូបង្រៀន" },
      { href: "/teacher-reports", label: "របាយការណ៍ពីគ្រូ" },
      { href: "/salary", label: "របាយការណ៍ប្រាក់ខែ", roles: MONEY },
    ],
  },
  {
    key: "academic", kh: "គ្រប់គ្រងការសិក្សា", en: "Academic Management", icon: "📚",
    items: [
      { href: "/r/courses", label: "វគ្គសិក្សា" },
      { href: "/r/classes", label: "ថ្នាក់រៀន / កាលវិភាគ" },
      { href: "/class-lists", label: "បញ្ជីសិស្សតាមថ្នាក់" },
    ],
  },
  {
    key: "finance", kh: "គ្រប់គ្រងហិរញ្ញវត្ថុ", en: "Financial Management", icon: "💰",
    items: [
      { href: "/r/invoices", label: "វិក្កយបត្រ", roles: FINANCE_ROLES },
      { href: "/payments", label: "ការទូទាត់", roles: FINANCE_ROLES },
      { href: "/income", label: "ចំណូល", roles: FINANCE_ROLES },
      { href: "/r/expenses", label: "ចំណាយ", roles: FINANCE_ROLES },
      { href: "/books", label: "សៀវភៅ (លក់ / ស្តុក)", roles: FINANCE_ROLES },
      { href: "/net-balance", label: "ចំណេញ-ខាត", roles: MONEY },
      { href: "/daily-closing", label: "បិទបញ្ជីប្រចាំថ្ងៃ", roles: FINANCE_ROLES },
      { href: "/reports", label: "របាយការណ៍", roles: MONEY },
    ],
  },
  {
    key: "attendance", kh: "គ្រប់គ្រងវត្តមាន", en: "Attendance", icon: "🗓️",
    items: [
      { href: "/attendance", label: "តារាងវត្តមាន (ប្រចាំខែ)" },
      { href: "/attendance/all", label: "រូបភាពគ្រប់ថ្នាក់ (ZIP)" },
      { href: "/attendance/report", label: "របាយការណ៍វត្តមាន" },
      { href: "/staff-attendance", label: "វត្តមានបុគ្គលិក / គ្រូ", roles: FINANCE_ROLES },
    ],
  },
  {
    key: "exam", kh: "គ្រប់គ្រងការប្រឡង", en: "Examination", icon: "📝",
    items: [
      { href: "/r/exams", label: "ការប្រឡង" },
      { href: "/exams/ranking", label: "លទ្ធផល និងចំណាត់ថ្នាក់" },
    ],
  },
  {
    key: "admin", kh: "គ្រប់គ្រងរដ្ឋបាល", en: "Administration", icon: "🏛️",
    items: [
      { href: "/r/staff", label: "បុគ្គលិក" },
      { href: "/notifications", label: "ការជូនដំណឹង / Telegram" },
      { href: "/r/notices", label: "សេចក្តីជូនដំណឹង" },
      { href: "/staff-attendance", label: "កត់ត្រាវត្តមានបុគ្គលិក", roles: FINANCE_ROLES },
      { href: "/r/users", label: "អ្នកប្រើប្រាស់", roles: ["ADMIN"] },
      { href: "/activity", label: "ព័ត៌មានប្រើប្រាស់", roles: ["ADMIN"] },
      { href: "/settings", label: "ការកំណត់", roles: ["ADMIN"] },
    ],
  },
  {
    key: "marketing", kh: "ទីផ្សារ និងចុះឈ្មោះ", en: "Marketing & Enrollment", icon: "📣",
    items: [
      { href: "/r/leads", label: "អ្នកចាប់អារម្មណ៍ (Leads)" },
      { href: "/r/campaigns", label: "យុទ្ធនាការ" },
      { href: "/students/new", label: "ចុះឈ្មោះសិស្សថ្មី", roles: FINANCE_ROLES },
    ],
  },
];

export const canSee = (item: NavItem, role: string) => !item.roles || item.roles.includes(role as Role);
