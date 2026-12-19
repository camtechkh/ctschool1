# ប្រព័ន្ធគ្រប់គ្រងសាលា · School Management System

Next.js 16 + PostgreSQL (Neon) · Deploy លើ Vercel · ចំណុចប្រទាក់ជាភាសាខ្មែរ · © Camtech (ខេមធិច)

## ម៉ូឌុលទាំង ៨ (តាមរចនាសម្ព័ន្ធ)

| ម៉ូឌុល | ទំព័រ |
|---|---|
| 🎓 គ្រប់គ្រងសិស្ស | បញ្ជីសិស្ស, ប្រវត្តិរូបសិស្ស (ថ្នាក់, វត្តមាន, ពិន្ទុ, វិក្កយបត្រ) |
| 👩‍🏫 គ្រប់គ្រងគ្រូ | បញ្ជីគ្រូ, មុខវិជ្ជា, ប្រាក់ខែ, ថ្នាក់កំពុងបង្រៀន |
| 📚 គ្រប់គ្រងការសិក្សា | វគ្គសិក្សា (ម៉ោង, តម្លៃ), ថ្នាក់រៀន, បញ្ចូល/ដកសិស្សពីថ្នាក់ |
| 💰 គ្រប់គ្រងហិរញ្ញវត្ថុ | សង្ខេប (ចំណូល/ចំណាយ/ចំណេញ), វិក្កយបត្រ + បោះពុម្ព A4, ការទូទាត់ (សាច់ប្រាក់/ABA), ចំណាយ |
| 🗓️ គ្រប់គ្រងវត្តមាន | ស្រង់វត្តមានតាមថ្នាក់/ថ្ងៃ (វត្តមាន, យឺត, ច្បាប់, អវត្តមាន), របាយការណ៍ |
| 📝 គ្រប់គ្រងការប្រឡង | ការប្រឡង, បញ្ចូលពិន្ទុ, និទ្ទេស A–F, ចំណាត់ថ្នាក់ |
| 🏛️ គ្រប់គ្រងរដ្ឋបាល | បុគ្គលិក, សេចក្តីជូនដំណឹង, អ្នកប្រើប្រាស់ (Admin/Staff/Teacher), ព័ត៌មានសាលា |
| 📣 ទីផ្សារ និងចុះឈ្មោះ | Leads, យុទ្ធនាការ, ចុះឈ្មោះសិស្សថ្មី (សិស្ស + ថ្នាក់ + វិក្កយបត្រ + បង់ប្រាក់ ក្នុងទម្រង់តែមួយ) |

## Deploy (GitHub → Vercel → Neon)

1. **GitHub**: បង្កើត repo ថ្មី រួច push កូដនេះ
   ```bash
   git init && git add . && git commit -m "School Management System v1.0"
   git branch -M main
   git remote add origin https://github.com/<account>/<repo>.git
   git push -u origin main
   ```
2. **Vercel** → Add New → Project → Import repo នោះ (Framework: Next.js, មិនចាំបាច់ប្តូរអ្វីទេ)
3. **Neon**: ក្នុង Vercel project → Storage → Create Database → Neon → Connect
   (Vercel នឹងដាក់ `DATABASE_URL` ឱ្យស្វ័យប្រវត្តិ)
4. **Environment Variables** (Settings → Environment Variables):
   - `AUTH_SECRET` = អក្សរវែងចៃដន្យណាមួយ (ឧ. 40 តួ)
   - `ADMIN_EMAIL` និង `ADMIN_PASSWORD` = គណនី Admin ដំបូង (បើមិនដាក់: admin@example.com / admin123)
5. **Redeploy** (Deployments → ⋯ → Redeploy)។ ពេល build វានឹងបង្កើតតារាង និងបញ្ចូលទិន្នន័យគំរូដោយស្វ័យប្រវត្តិ (តែលើកដំបូង ពេល DB ទទេ)។
6. ចូលប្រព័ន្ធ រួចប្តូរពាក្យសម្ងាត់នៅ **ការកំណត់**។

> ចំណាំ: ការ build លើកក្រោយៗ មិនលុប ឬបញ្ចូលទិន្នន័យគំរូម្តងទៀតទេ។

## ដំណើរការលើកុំព្យូទ័រ (Local)

```bash
npm install
cp .env.example .env.local   # ដាក់ DATABASE_URL របស់អ្នក
npm run db:setup             # បង្កើតតារាង + ទិន្នន័យគំរូ
npm run dev                  # http://localhost:3000
```

## រចនាសម្ព័ន្ធកូដ

- `scripts/schema.sql` – តារាងទាំងអស់ · `scripts/setup-db.mjs` – បង្កើតតារាង + ទិន្នន័យគំរូ
- `lib/resources.ts` – កំណត់ field/column នៃទំព័របញ្ជី (បន្ថែម field ថ្មីនៅទីនេះ + ក្នុង schema.sql)
- `lib/actions.ts` – Server actions (រក្សាទុក, លុប, វត្តមាន, ពិន្ទុ, បង់ប្រាក់, ចុះឈ្មោះ)
- `lib/modules.ts` – ម៉ូឌុលទាំង ៨ និង menu
- `app/(app)/…` – ទំព័រនីមួយៗ
