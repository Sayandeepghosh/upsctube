import { Prisma } from "@prisma/client";
import { db } from "./db";
import {
  type Assignment,
  type Detail,
  type Info,
  type Kind,
  image,
  seconds,
  extract,
  fetchSource,
  ImportError,
} from "./youtube";
type Tx = Prisma.TransactionClient;
export async function rebuild(tx: Tx) {
  await tx.video.deleteMany({
    where: { standalone: false, courses: { none: {} } },
  });
  await tx.channel.deleteMany({
    where: { videos: { none: {} }, playlists: { none: {} } },
  });
  await tx.$executeRaw`DELETE FROM LectureSearch`;
  await tx.$executeRaw`INSERT INTO LectureSearch(rowid,title,topics,channel,courses,description)
 SELECT v.id, v.title, group_concat(s.name||' '||ifnull(t.name,''),' '), c.name,
 group_concat(ifnull(p.editorialTitle,'')||' '||p.title,' '), v.description
 FROM Classification a JOIN Video v ON v.id=a.videoId
 JOIN Subject s ON a.subjectId=s.id LEFT JOIN Subcategory t ON t.id=a.subcategoryId
 JOIN Channel c ON c.id=v.channelId LEFT JOIN Playlist p ON p.id=a.playlistId GROUP BY v.id`;
}
async function classification(tx: Tx, a: Assignment) {
  const s = await tx.subject.findUnique({
    where: { slug: a.subject },
    include: { topics: true },
  });
  const t = s?.topics.find((x) => x.slug === a.topic);
  if (!s || (a.topic && !t))
    throw new ImportError("Select a valid subject and matching subcategory.");
  return { subjectId: s.id, subcategoryId: t?.id ?? null };
}
function metadata(info: Info) {
  return {
    title: info.title,
    description: info.description,
    thumbnailUrl: image(info),
  };
}
async function setCourse(
  tx: Tx,
  key: string,
  a: Assignment,
  data?: ReturnType<typeof metadata> & {
    channelId: number;
    lastSyncedAt: Date;
  },
) {
  const category = await classification(tx, a);
  const where = { youtubePlaylistId: key };
  const fields = {
    language: a.language,
    enabled: a.enabled,
    editorialTitle: a.editorialTitle || null,
  };
  const update = {
    ...fields,
    ...data,
    category: { upsert: { create: category, update: category } },
  };
  const p = data
    ? await tx.playlist.upsert({
        where,
        create: {
          youtubePlaylistId: key,
          ...data,
          ...fields,
          category: { create: category },
        },
        update,
      })
    : await tx.playlist.update({ where, data: update });
  await tx.video.updateMany({
    where: {
      category: null,
      courses: { some: { playlistId: p.id }, every: { playlistId: p.id } },
    },
    data: { language: a.language },
  });
  return p.id;
}
async function setVideo(tx: Tx, key: string, a: Assignment) {
  const category = await classification(tx, a);
  await tx.video.update({
    where: { youtubeVideoId: key },
    data: {
      language: a.language,
      category: { upsert: { create: category, update: category } },
    },
  });
}
export async function manage(kind: Kind, key: string, a?: Assignment) {
  const id = extract(key, kind);
  await db.$transaction(
    async (tx) => {
      if (a) {
        if (kind === "playlist") await setCourse(tx, id, a);
        else await setVideo(tx, id, a);
      } else if (kind === "playlist")
        await tx.playlist.delete({ where: { youtubePlaylistId: id } });
      else await tx.video.delete({ where: { youtubeVideoId: id } });
      await rebuild(tx);
    },
    { timeout: 60000 },
  );
}
export async function synchronize(
  kind: Kind,
  input: string,
  assign?: Assignment,
  prefetched?: ReadonlyMap<string, Detail>,
) {
  const key = extract(input, kind);
  const log = await db.syncLog.create({
    data: { source: kind + "/" + key, status: "Connecting" },
  });
  const where = { id: log.id };
  try {
    const result = await fetchSource(
      kind,
      key,
      async (status) => {
        await db.syncLog.update({ where, data: { status } });
      },
      prefetched,
    );
    const { info, items, details, repeats } = result;
    return await db.$transaction(
      async (tx) => {
        const channels = new Map<string, number>();
        async function channel(s: Info) {
          const youtubeChannelId = s.channelId,
            name = s.channelTitle;
          const known = channels.get(youtubeChannelId);
          if (known) return known;
          const row = await tx.channel.upsert({
            where: { youtubeChannelId },
            create: { youtubeChannelId, name },
            update: { name },
          });
          channels.set(youtubeChannelId, row.id);
          return row.id;
        }
        const lastSyncedAt = new Date();
        let playlistId: number | undefined,
          language = assign?.language as string | undefined;
        if (info) {
          const fields = {
            ...metadata(info),
            channelId: await channel(info),
            lastSyncedAt,
          };
          if (assign) playlistId = await setCourse(tx, key, assign, fields);
          else {
            const p = await tx.playlist.update({
              where: { youtubePlaylistId: key },
              data: fields,
            });
            playlistId = p.id;
            language = p.language;
          }
          await tx.playlistVideo.deleteMany({ where: { playlistId } });
        }
        let videosAdded = 0,
          videosUpdated = 0,
          unavailable = 0,
          duplicates = repeats;
        for (const [youtubeVideoId, entry] of items) {
          const v = details.get(youtubeVideoId);
          const prior = await tx.video.findUnique({
            where: { youtubeVideoId },
            select: { id: true, language: true },
          });
          if (prior) {
            videosUpdated++;
            if (assign) duplicates++;
          } else videosAdded++;
          if (!language && !prior)
            throw new ImportError(
              "Source was removed. Import again with a classification.",
            );
          const available =
            !!v &&
            v.status.privacyStatus === "public" &&
            (!v.status.uploadStatus || v.status.uploadStatus === "processed");
          const embeddable = available && !!v?.status.embeddable;
          if (!embeddable) unavailable++;
          const data = {
            ...(v && available
              ? metadata(v.snippet)
              : { title: "", description: "", thumbnailUrl: "" }),
            channelId: v && available ? await channel(v.snippet) : null,
            durationSeconds:
              v && available ? seconds(v.contentDetails.duration) : 0,
            publishedAt:
              v && available ? new Date(v.snippet.publishedAt) : null,
            available,
            embeddable,
            lastSyncedAt,
            reason: !available
              ? v?.status.privacyStatus === "unlisted"
                ? "Unlisted video"
                : entry.reason
              : !embeddable
                ? "Embedding disabled"
                : null,
            ...(kind === "video" ? { standalone: true } : {}),
          };
          const record = await tx.video.upsert({
            where: { youtubeVideoId },
            create: {
              youtubeVideoId,
              language: language || prior!.language,
              ...data,
            },
            update: data,
          });
          if (playlistId)
            await tx.playlistVideo.create({
              data: {
                playlistId,
                position: entry.position,
                videoId: record.id,
              },
            });
          else if (assign) await setVideo(tx, youtubeVideoId, assign);
        }
        await rebuild(tx);
        return tx.syncLog.update({
          where,
          data: {
            status: "Complete",
            completedAt: new Date(),
            videosAdded,
            videosUpdated,
            duplicates,
            unavailable,
          },
        });
      },
      { timeout: 180000, maxWait: 10000 },
    );
  } catch (e) {
    const errorMessage =
      e instanceof ImportError
        ? e.message
        : e instanceof Prisma.PrismaClientKnownRequestError
          ? "Database update failed (" +
            e.code +
            "). Check the source and retry."
          : "Invalid API response or database error. No catalogue changes saved.";
    return db.syncLog.update({
      where,
      data: { status: "Failed", completedAt: new Date(), errorMessage },
    });
  }
}
export async function sources() {
  const [p, v] = await Promise.all([
    db.playlist.findMany({ select: { youtubePlaylistId: true } }),
    db.video.findMany({
      where: { standalone: true },
      select: { youtubeVideoId: true },
    }),
  ]);
  return [
    ...p.map((x) => ({ kind: "playlist" as const, id: x.youtubePlaylistId })),
    ...v.map((x) => ({ kind: "video" as const, id: x.youtubeVideoId })),
  ];
}
export async function expire() {
  const cutoff = new Date(Date.now() - 29 * 86400000);
  return db.$transaction(
    async (tx) => {
      const p = await tx.playlist.deleteMany({
        where: { lastSyncedAt: { lte: cutoff } },
      });
      const v = await tx.video.deleteMany({
        where: { lastSyncedAt: { lte: cutoff } },
      });
      await tx.syncLog.deleteMany({ where: { startedAt: { lte: cutoff } } });
      if (p.count + v.count) await rebuild(tx);
      return p.count + v.count;
    },
    { timeout: 60000 },
  );
}
