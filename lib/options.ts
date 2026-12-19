// Labels + badge colors for every status/enum value used in the system
type Opt = Record<string, [string, string]>; // value -> [Khmer label, tailwind classes]

const green = "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30";
const blue = "bg-sky-500/15 text-sky-300 ring-sky-500/30";
const amber = "bg-amber-500/15 text-amber-300 ring-amber-500/30";
const red = "bg-rose-500/15 text-rose-300 ring-rose-500/30";
const gray = "bg-slate-500/15 text-slate-300 ring-slate-500/30";
const violet = "bg-violet-500/15 text-violet-300 ring-violet-500/30";

export const OPTIONS: Record<string, Opt> = {
  studentStatus: {
    ACTIVE: ["កំពុងសិក្សា", green],
    GRADUATED: ["បញ្ចប់ការសិក្សា", blue],
    SUSPENDED: ["ផ្អាក", amber],
    DROPPED: ["ឈប់រៀន", red],
  },
  yesno: { true: ["បាទ/ចាស", green], false: ["ទេ", gray] },
  activeStatus: { ACTIVE: ["សកម្ម", green], INACTIVE: ["អសកម្ម", gray] },
  classStatus: { UPCOMING: ["រៀបនឹងចាប់ផ្តើម", amber], RUNNING: ["កំពុងដំណើរការ", green], DONE: ["បានបញ្ចប់", gray] },
  gender: { M: ["ប្រុស", blue], F: ["ស្រី", violet] },
  role: {
    ADMIN: ["អ្នកគ្រប់គ្រងកំពូល", red],
    ACCOUNTANT: ["គណនេយ្យករ", amber],
    STAFF: ["បុគ្គលិកទទួលភ្ញៀវ", blue],
    TEACHER: ["គ្រូបង្រៀន", green],
  },
  method: {
    CASH: ["សាច់ប្រាក់", green], ABA: ["ABA", blue], QR: ["QR Code", violet], BANK: ["ធនាគារ", amber], WING: ["Wing", red], OTHER: ["ផ្សេងៗ", gray],
  },
  salaryType: { FIXED: ["ប្រាក់ខែថេរ", blue], HOURLY: ["គិតតាមម៉ោង", amber] },
  enrollStatus: { STUDYING: ["កំពុងសិក្សា", green], COMPLETED: ["បញ្ចប់", blue], SUSPENDED: ["ផ្អាក", amber], DROPPED: ["ឈប់រៀន", red] },
  plan: {
    UNPAID: ["មិនទាន់បង់ (ចុះឈ្មោះមុន)", red], FULL: ["បង់ផ្តាច់ (ពេញ)", green], PARTIAL: ["បង់ខ្លះ", amber],
    MONTHLY: ["បង់ជារំលស់ (ខែម្តងៗ)", violet], FREE: ["Free (មិនបង់ប្រាក់)", blue],
  },
  incomeCategory: {
    TUITION: ["ថ្លៃសិក្សា", green], MONTHLY: ["បង់បន្ថែម / រំលស់ខែ", violet], BOOK: ["ថ្លៃសៀវភៅ", blue],
    CERTIFICATE: ["សញ្ញាបត្រ", amber], SPONSOR: ["ជំនួយ / ឧបត្ថម្ភ", gray], OTHER: ["ផ្សេងៗ", gray],
  },
  certKind: { COMPLETION: ["វិញ្ញាបនបត្របញ្ចប់វគ្គ", blue], APPRECIATION: ["បណ្ណសរសើរ", amber], IDCARD: ["កាតសិស្ស", green] },
  certStatus: { VALID: ["មានសុពលភាព", green], REVOKED: ["បានដកហូត", red] },
  examType: { QUIZ: ["តេស្តខ្លី", gray], MIDTERM: ["ពាក់កណ្តាលវគ្គ", blue], FINAL: ["បញ្ចប់វគ្គ", violet] },
  expenseCategory: {
    SALARY_STAFF: ["ប្រាក់ខែបុគ្គលិក", violet],
    SALARY_TEACHER: ["ប្រាក់ខែគ្រូបង្រៀន", violet],
    SALARY: ["ប្រាក់ខែ", violet],
    RENT: ["ជួលអគារ", blue],
    UTILITY: ["អគ្គិសនី / ទឹក", amber],
    SUPPLIES: ["សម្ភារៈការិយាល័យ", green],
    MARKETING: ["ទីផ្សារ", red],
    MAINTENANCE: ["ថែទាំ", gray],
    OTHER: ["ផ្សេងៗ", gray],
  },
  attendance: { P: ["វត្តមាន", green], L: ["យឺត", amber], E: ["ច្បាប់", blue], A: ["អវត្តមាន", red] },
  leadSource: {
    FACEBOOK: ["Facebook", blue],
    TELEGRAM: ["Telegram", blue],
    TIKTOK: ["TikTok", violet],
    WALKIN: ["មកផ្ទាល់", green],
    REFERRAL: ["ណែនាំដោយមិត្ត", amber],
  },
  leadStatus: {
    NEW: ["ថ្មី", blue],
    CONTACTED: ["បានទាក់ទង", amber],
    TRIAL: ["រៀនសាកល្បង", violet],
    ENROLLED: ["បានចុះឈ្មោះ", green],
    LOST: ["មិនចុះឈ្មោះ", red],
  },
  campaignChannel: {
    FACEBOOK: ["Facebook", blue],
    TELEGRAM: ["Telegram", blue],
    TIKTOK: ["TikTok", violet],
    FLYER: ["ខិត្តប័ណ្ណ", amber],
    EVENT: ["ព្រឹត្តិការណ៍", green],
  },
  campaignStatus: { ACTIVE: ["កំពុងដំណើរការ", green], PLANNED: ["គម្រោង", amber], ENDED: ["បានបញ្ចប់", gray] },
  invoiceStatus: { PAID: ["បង់ប្រាក់ហើយ", green], PARTIAL: ["បង់ខ្លះ", amber], UNPAID: ["មិនទាន់បង់", red], CANCELLED: ["បានលុបចោល", gray] },
  payStatus: { PAID: ["បង់គ្រប់", green], OWING: ["បង់ខ្វះ / ជំពាក់", red], MONTHLY: ["កំពុងបង់ខែ", violet], NONE: ["មិនទាន់មានវិក្កយបត្រ", gray], FREE: ["Free", blue] },
};

export const optionList = (name: string) => Object.entries(OPTIONS[name]).map(([v, [l]]) => [v, l] as [string, string]);
