import { sql, one } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { FINANCE_ROLES } from "@/lib/modules";
import { Flash, PageHeader } from "@/components/ui";
import NewStudentForm from "./NewStudentForm";

export default async function NewStudentPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireSession(FINANCE_ROLES);
  const sp = await searchParams;
  const lead = sp.lead ? await one<any>("SELECT id, name, phone, course_id FROM leads WHERE id=$1", [Number(sp.lead)]) : null;
  const classes = await sql<any>(
    `SELECT c.id, c.name, c.capacity, c.open_enroll, c.status, co.id AS course_id, co.name AS course, co.fee::float AS fee,
       (SELECT COUNT(*) FROM enrollments e WHERE e.class_id=c.id AND e.status='STUDYING')::int AS size
     FROM classes c JOIN courses co ON co.id=c.course_id WHERE c.status<>'DONE' ORDER BY c.name`
  );
  return (
    <div className="max-w-4xl">
      <PageHeader title="បន្ថែមសិស្សថ្មី" sub="🎓 ព័ត៌មានសិស្ស · ចុះឈ្មោះថ្នាក់រៀន និងទូទាត់ (ស្រេចចិត្ត)" />
      <Flash sp={sp} />
      {lead && <div className="mb-4 rounded-lg bg-sky-500/10 px-4 py-2 text-sm text-sky-300">ចុះឈ្មោះពី Lead: {lead.name} ({lead.phone})</div>}
      <NewStudentForm classes={classes} lead={lead} />
    </div>
  );
}
