import "dotenv/config";
import { writeFile } from "node:fs/promises";
import { db } from "../lib/db";

// Keep only curator decisions in Git. Re-fetch YouTube metadata for every deployment.
async function exportSources() {
  const include = { subject: true, subcategory: true };
  const playlists = await db.playlist.findMany({
    where: { enabled: true },
    include: { category: { include } },
    orderBy: { id: "asc" },
  });
  const videos = await db.video.findMany({
    where: {
      category: { isNot: null },
      available: true,
      embeddable: true,
      OR: [
        { standalone: true },
        { courses: { some: { playlist: { enabled: true } } } },
      ],
    },
    include: { category: { include } },
    orderBy: { id: "asc" },
  });
  function fields(r: {
    language: string;
    category: {
      subject: { slug: string };
      subcategory: { slug: string } | null;
    } | null;
  }) {
    if (!r.category) throw Error("Source without classification");
    return {
      subject: r.category.subject.slug,
      language: r.language,
      ...(r.category.subcategory ? { topic: r.category.subcategory.slug } : {}),
    };
  }
  const sources = {
    playlists: playlists.map((p) => ({
      id: p.youtubePlaylistId,
      ...fields(p),
      ...(p.editorialTitle ? { editorialTitle: p.editorialTitle } : {}),
    })),
    videos: videos
      .filter((v) => v.standalone)
      .map((v) => ({ id: v.youtubeVideoId, ...fields(v) })),
    overrides: videos
      .filter((v) => !v.standalone)
      .map((v) => ({ id: v.youtubeVideoId, ...fields(v) })),
  };
  if (!sources.playlists.length && !sources.videos.length)
    throw Error("Empty database. Kept the existing source list.");
  await writeFile("catalogue.json", JSON.stringify(sources, null, 2) + "\n");
  console.log(
    "Exported",
    sources.playlists.length,
    "playlists,",
    sources.videos.length,
    "standalone lectures,",
    sources.overrides.length,
    "classifications",
  );
}
exportSources().finally(() => db.$disconnect());
