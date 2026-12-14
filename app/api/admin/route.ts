import { z } from "zod";
import { db } from "@/lib/db";
import { authorize } from "@/lib/auth";
import { assignment, ImportError } from "@/lib/youtube";
import { manage, sources, synchronize } from "@/lib/importer";

const form = z.object({
  action: z.enum(["read", "import", "sync", "sources", "edit", "remove"]),
  kind: z.enum(["video", "playlist"]).default("playlist"),
  id: z.string().max(2048).default(""),
  data: assignment.optional(),
  page: z.number().int().nonnegative().max(100000).default(0),
  filter: z.string().max(100).default(""),
  unavailable: z.boolean().default(false),
});
const category = { include: { subject: true, subcategory: true } } as const;
async function read({ kind, page, filter, unavailable }: z.infer<typeof form>) {
  const logs = await db.syncLog.findMany({ orderBy: { id: "desc" }, take: 30 });
  const opts = { orderBy: { id: "desc" as const }, take: 21, skip: page * 20 };
  const rows =
    kind === "playlist"
      ? (
          await db.playlist.findMany({
            ...opts,
            where: {
              OR: [
                { title: { contains: filter } },
                { youtubePlaylistId: { contains: filter } },
                { editorialTitle: { contains: filter } },
              ],
            },
            include: { category, _count: { select: { entries: true } } },
          })
        ).map((x) => ({
          id: x.youtubePlaylistId,
          title: x.title,
          details: x._count.entries + " entries",
          subject: x.category?.subject.slug,
          topic: x.category?.subcategory?.slug,
          language: x.language,
          editorialTitle: x.editorialTitle,
          enabled: x.enabled,
          date: x.lastSyncedAt,
        }))
      : (
          await db.video.findMany({
            ...opts,
            where: {
              ...(unavailable ? { embeddable: false } : {}),
              OR: [
                { title: { contains: filter } },
                { youtubeVideoId: { contains: filter } },
              ],
            },
            include: {
              category,
              courses: { include: { playlist: { include: { category } } } },
            },
          })
        ).map((x) => {
          const match = x.courses.find(
            (c) => c.playlist.language === x.language,
          );
          const c =
            x.category ??
            match?.playlist.category ??
            x.courses[0]?.playlist.category;
          return {
            id: x.youtubeVideoId,
            title: x.title || x.youtubeVideoId,
            details: [
              x.reason,
              x.standalone ? "Individual import" : "",
              x.courses.length + " playlists",
              x.courses.length && !match ? "Language differs from course" : "",
            ]
              .filter(Boolean)
              .join(" · "),
            subject: c?.subject.slug,
            topic: c?.subcategory?.slug,
            language: x.language,
            date: x.lastSyncedAt,
          };
        });
  return {
    rows: rows.slice(0, 20),
    more: rows.length > 20,
    logs,
    configured: !!process.env.YOUTUBE_API_KEY,
  };
}
export async function POST(req: Request) {
  const status = authorize(req);
  if (status !== 200)
    return Response.json(
      {
        error:
          status === 503
            ? "Set ADMIN_PASSWORD in .env and restart the server."
            : status === 429
              ? "Too many attempts. Try again in a minute."
              : "Access denied. Check the administrator password.",
      },
      { status },
    );
  try {
    const input = form.parse(await req.json());
    const { action, kind, id, data } = input;
    if (action === "read") return Response.json(await read(input));
    if (action === "sources")
      return Response.json({ sources: await sources() });
    if ((action === "import" || action === "edit") && !data)
      throw new ImportError("Classification required.");
    if (action === "import" || action === "sync") {
      const result = await synchronize(
        kind,
        id,
        action === "import" ? data : undefined,
      );
      return Response.json(
        { result, error: result.errorMessage },
        { status: result.errorMessage ? 422 : 200 },
      );
    }
    await manage(kind, id, action === "edit" ? data : undefined);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof ImportError
            ? e.message
            : "Check the input and source, then try again.",
      },
      { status: 400 },
    );
  }
}
