import "dotenv/config";
import { z } from "zod";
import { readFile } from "node:fs/promises";
import { db } from "../lib/db";
import { synchronize, rebuild } from "../lib/importer";
import { assignment, extract, fetchDetails } from "../lib/youtube";
const source = assignment.extend({ id: z.string() });
const manifest = z.object({
  playlists: z.array(source),
  videos: z.array(source),
  overrides: z.array(source),
});
async function run() {
  if (!process.env.YOUTUBE_API_KEY)
    throw Error("Set the repository secret YOUTUBE_API_KEY.");
  if ((await db.playlist.count()) || (await db.video.count()))
    throw Error("Use a fresh deployment database for pages:import.");
  const data = manifest.parse(
    JSON.parse(await readFile("catalogue.json", "utf8")),
  );
  const subjects = await db.subject.findMany({ include: { topics: true } });
  function lookup(row: z.infer<typeof source>) {
    const subject = subjects.find((s) => s.slug === row.subject);
    const topic = subject?.topics.find((t) => t.slug === row.topic);
    if (!subject || (row.topic && !topic))
      throw Error("Invalid classification on " + row.id);
    return { subjectId: subject.id, subcategoryId: topic?.id ?? null };
  }
  for (const row of [...data.playlists, ...data.videos, ...data.overrides])
    lookup(row);
  for (const kind of ["playlist", "video"] as const) {
    const details =
      kind === "video"
        ? await fetchDetails(data.videos.map((row) => extract(row.id, "video")))
        : undefined;
    const seen = new Set<string>();
    for (const row of kind === "playlist" ? data.playlists : data.videos) {
      const id = extract(row.id, kind);
      if (seen.has(id)) throw Error("Repeated source " + id);
      seen.add(id);
      const result = await synchronize(kind, id, row, details);
      if (result.errorMessage)
        throw Error("Unable to refresh " + id + " — " + result.errorMessage);
      console.log(
        kind,
        id,
        result.videosAdded,
        "added,",
        result.unavailable,
        "unavailable",
      );
    }
  }
  await db.$transaction(
    async (tx) => {
      for (const row of data.overrides) {
        const item = await tx.video.findUnique({
          where: { youtubeVideoId: extract(row.id, "video") },
        });
        if (!item || item.standalone) continue;
        const category = lookup(row);
        await tx.video.update({
          where: { id: item.id },
          data: {
            language: row.language,
            category: { upsert: { create: category, update: category } },
          },
        });
      }
      await rebuild(tx);
    },
    { timeout: 120000 },
  );
}
run().finally(() => db.$disconnect());
