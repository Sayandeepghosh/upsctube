import "dotenv/config";
import { db } from "../lib/db";
import { subjects } from "../lib/subjects";
export async function seed() {
  for (const { topics, ...data } of subjects) {
    const { id: subjectId } = await db.subject.upsert({
      where: { slug: data.slug },
      create: data,
      update: data,
    });
    await db.$transaction(
      topics.map((t) =>
        db.subcategory.upsert({
          where: { subjectId_slug: { subjectId, slug: t.slug } },
          create: { ...t, subjectId },
          update: t,
        }),
      ),
    );
  }
}
if (process.argv[1]?.endsWith("seed.ts"))
  seed().finally(() => db.$disconnect());
