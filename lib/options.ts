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
  activeStatus: { ACTIVE: ["សកម្ម", green], INACTIVE: ["អសកម្ម", gray] },
  classStatus: { UPCOMING: ["រៀបនឹងចាប់ផ្តើម", amber], RUNNING: ["កំពុងដំណើរការ", green], DONE: ["បានបញ្ចប់", gray] },
  gender: { M: ["ប្រុស", blue], F: ["ស្រី", violet] },
  role: { ADMIN: ["អ្នកគ្រប់គ្រង", red], STAFF: ["បុគ្គលិក", blue], TEACHER: ["គ្រូ", green] },
  method: { CASH: ["សាច់ប្រាក់", green], ABA: ["ABA", blue], OTHER: ["ផ្សេងៗ", gray] },
  examType: { QUIZ: ["តេស្តខ្លី", gray], MIDTERM: ["ពាក់កណ្តាលវគ្គ", blue], FINAL: ["បញ្ចប់វគ្គ", violet] },
  expenseCategory: {
    SALARY: ["ប្រាក់ខែ", violet],
    RENT: ["ថ្លៃជួល", blue],
    UTILITY: ["ទឹក ភ្លើង អ៊ីនធឺណិត", amber],
    SUPPLIES: ["សម្ភារៈ", green],
    MARKETING: ["ទីផ្សារ", red],
    MAINTENANCE: ["ជួសជុល", gray],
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
  invoiceStatus: { PAID: ["បង់គ្រប់", green], PARTIAL: ["បង់ខ្វះ", amber], UNPAID: ["មិនទាន់បង់", red] },
};

export const optionList = (name: string) => Object.entries(OPTIONS[name]).map(([v, [l]]) => [v, l] as [string, string]);
