import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import CardStudio from "./CardStudio";

export default async function CardsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession();
  const sp = await searchParams;
  const school = await one<any>("SELECT school_name, school_name_en, address, phone, email, logo, signer_name, signer_title, academic_year FROM settings WHERE id=1");
  const classes = await sql<any>(
    `SELECT c.id, c.name, co.name AS course FROM classes c JOIN courses co ON co.id=c.course_id ORDER BY CASE c.status WHEN 'RUNNING' THEN 0 WHEN 'UPCOMING' THEN 1 ELSE 2 END, c.name`
  );
  const students = await sql<any>(
    `SELECT s.id, s.code, s.name_kh, s.name_en, s.gender, s.dob, s.phone, s.photo,
       COALESCE(json_agg(json_build_object('class_id', e.class_id)) FILTER (WHERE e.class_id IS NOT NULL), '[]') AS cls
     FROM students s LEFT JOIN enrollments e ON e.student_id=s.id
     WHERE s.status IN ('ACTIVE','GRADUATED') GROUP BY s.id ORDER BY s.name_kh`
  );
  const grades = await sql<any>(
    `SELECT r.student_id, e.class_id, ROUND(100.0*SUM(r.score)/NULLIF(SUM(e.max_score),0)) AS pct
     FROM exam_results r JOIN exams e ON e.id=r.exam_id WHERE r.score IS NOT NULL GROUP BY r.student_id, e.class_id`
  );
  return (
    <div>
      <div className="print:hidden"><PageHeader title="ស្ទូឌីយោកាត និងបណ្ណសរសើរ" sub="🪪 កាតសិស្ស · 🏅 បណ្ណសរសើរ · 🎓 វិញ្ញាបនបត្របញ្ចប់វគ្គ — ជ្រើសគំរូ ជ្រើសសិស្ស រួច Print / PDF / រូបភាព" /></div>
      <CardStudio
        school={school} classes={classes}
        students={students.map((s) => ({ ...s, classIds: (s.cls as any[]).map((x) => x.class_id) }))}
        grades={grades} initialClass={Number(sp.class || 0)} initialStudent={Number(sp.student || 0)}
      />
    </div>
  );
}
