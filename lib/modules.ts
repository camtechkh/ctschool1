// The 8 modules from the organization chart, and the pages under each one
export type NavItem = { href: string; label: string; adminOnly?: boolean };
export type Module = { key: string; kh: string; en: string; icon: string; color: string; items: NavItem[] };

export const MODULES: Module[] = [
  {
    key: "student", kh: "គ្រប់គ្រងសិស្ស", en: "Student Management", icon: "🎓", color: "from-sky-500 to-blue-600",
    items: [{ href: "/r/students", label: "បញ្ជីសិស្ស" }],
  },
  {
    key: "teacher", kh: "គ្រប់គ្រងគ្រូ", en: "Teacher Management", icon: "👩‍🏫", color: "from-emerald-500 to-teal-600",
    items: [{ href: "/r/teachers", label: "បញ្ជីគ្រូ" }],
  },
  {
    key: "academic", kh: "គ្រប់គ្រងការសិក្សា", en: "Academic Management", icon: "📚", color: "from-indigo-500 to-violet-600",
    items: [
      { href: "/r/courses", label: "វគ្គសិក្សា" },
      { href: "/r/classes", label: "ថ្នាក់រៀន" },
    ],
  },
  {
    key: "finance", kh: "គ្រប់គ្រងហិរញ្ញវត្ថុ", en: "Financial Management", icon: "💰", color: "from-amber-500 to-orange-600",
    items: [
      { href: "/finance", label: "សង្ខេបហិរញ្ញវត្ថុ" },
      { href: "/r/invoices", label: "វិក្កយបត្រ" },
      { href: "/payments", label: "ការទូទាត់" },
      { href: "/r/expenses", label: "ចំណាយ" },
    ],
  },
  {
    key: "attendance", kh: "គ្រប់គ្រងវត្តមាន", en: "Attendance", icon: "🗓️", color: "from-cyan-500 to-sky-600",
    items: [
      { href: "/attendance", label: "ស្រង់វត្តមាន" },
      { href: "/attendance/report", label: "របាយការណ៍វត្តមាន" },
    ],
  },
  {
    key: "exam", kh: "គ្រប់គ្រងការប្រឡង", en: "Examination", icon: "📝", color: "from-fuchsia-500 to-pink-600",
    items: [
      { href: "/r/exams", label: "ការប្រឡង" },
      { href: "/exams/ranking", label: "លទ្ធផល និងចំណាត់ថ្នាក់" },
    ],
  },
  {
    key: "admin", kh: "គ្រប់គ្រងរដ្ឋបាល", en: "Administration", icon: "🏛️", color: "from-slate-500 to-slate-700",
    items: [
      { href: "/r/staff", label: "បុគ្គលិក" },
      { href: "/r/notices", label: "សេចក្តីជូនដំណឹង" },
      { href: "/r/users", label: "អ្នកប្រើប្រាស់", adminOnly: true },
      { href: "/settings", label: "ព័ត៌មានសាលា", adminOnly: true },
    ],
  },
  {
    key: "marketing", kh: "ទីផ្សារ និងចុះឈ្មោះ", en: "Marketing & Enrollment", icon: "📣", color: "from-rose-500 to-red-600",
    items: [
      { href: "/r/leads", label: "អ្នកចាប់អារម្មណ៍ (Leads)" },
      { href: "/r/campaigns", label: "យុទ្ធនាការ" },
      { href: "/enroll", label: "ចុះឈ្មោះសិស្សថ្មី" },
    ],
  },
];

export const moduleByKey = (k: string) => MODULES.find((m) => m.key === k);
