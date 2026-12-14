import { Prisma } from "@prisma/client";
import { db } from "./db";
import { languages } from "./subjects";
import type { SearchRow } from "./suggestions";
export type Lecture = {
  expires: number;
  id: string;
  title: string;
  thumb: string;
  duration: number;
  channel: string;
  language: string;
  subject: string;
  slug: string;
  course: string | null;
};
export type Course = {
  id: string;
  title: string;
  channel: string;
  subject: string;
  language: string;
  thumb: string;
  ids: string[];
  duration: number;
};
export type Filter = {
  slug?: string;
  topic?: string;
  language?: string;
  min?: number;
  q?: string;
  ids?: string[];
  course?: string;
  seed?: number;
  page?: number;
  exclude?: string;
  prefer?: Lecture;
};
const limit = 24;
const from = Prisma.sql` FROM Classification a JOIN Video v ON v.id=a.videoId JOIN Channel c ON c.id=v.channelId
 JOIN Subject s ON a.subjectId=s.id LEFT JOIN Subcategory t ON t.id=a.subcategoryId LEFT JOIN Playlist p ON p.id=a.playlistId`;
function conditions(f: Filter) {
  const parts = [
    Prisma.sql`v.lastSyncedAt > ${new Date(Date.now() - 30 * 86400000)}`,
  ];
  if (f.slug) parts.push(Prisma.sql`s.slug=${f.slug}`);
  if (f.topic) parts.push(Prisma.sql`t.slug=${f.topic}`);
  if (f.language) parts.push(Prisma.sql`v.language=${f.language}`);
  parts.push(
    Prisma.sql`(p.id IS NULL OR p.lastSyncedAt > ${new Date(Date.now() - 30 * 86400000)})`,
  );
  if (f.course) parts.push(Prisma.sql`p.youtubePlaylistId=${f.course}`);
  if (f.min) parts.push(Prisma.sql`v.durationSeconds>=${f.min * 60}`);
  if (f.exclude) parts.push(Prisma.sql`v.youtubeVideoId!=${f.exclude}`);
  if (f.ids)
    parts.push(
      f.ids.length
        ? Prisma.sql`v.youtubeVideoId IN (${Prisma.join(f.ids)})`
        : Prisma.sql`0=1`,
    );
  if (f.q !== undefined) {
    const terms = f.q
      .normalize()
      .match(/[\p{L}\p{N}\p{M}]+/gu)
      ?.slice(0, 18)
      .map((t) => '"' + t + '"*')
      .join(" AND ");
    parts.push(
      terms
        ? Prisma.sql`v.id IN (SELECT rowid FROM LectureSearch WHERE LectureSearch MATCH ${terms})`
        : Prisma.sql`0=1`,
    );
  }
  return Prisma.join(parts, " AND ");
}
export async function searchRows() {
  return db.$queryRaw<
    SearchRow[]
  >`SELECT DISTINCT v.youtubeVideoId AS id, v.title,c.name AS channel,s.slug,t.slug AS topic ${from} WHERE ${conditions({})} ORDER BY v.id`;
}
export async function counts(f: Filter) {
  const rows = await db.$queryRaw<
    { language: string; n: bigint }[]
  >`SELECT v.language,count(DISTINCT v.id) AS n ${from} WHERE ${conditions(f)} GROUP BY v.language`;
  return languages.flatMap((language) => {
    const row = rows.find((r) => r.language === language);
    return row ? [{ language, count: Number(row.n) }] : [];
  });
}
export function bucket() {
  return Math.floor(Date.now() / 21600000);
}
// Each window interleaves its groups, so prolific channels and subjects cannot fill the first page.
export async function lectures(f: Filter = {}) {
  const offset = ((f.page || 1) - 1) * limit;
  const seed = f.seed ?? bucket();
  const eraStart = new Date((bucket() - 1460) * 21600000);
  const random = Prisma.sql`(((v.id * 2654435761 + ${seed} * 1597334677) & 2147483647) * ((v.id*48271+${seed}) & 2147483647)) & 2147483647`;
  const balance =
    !f.prefer && !f.course && f.q === undefined && !f.slug && !f.ids;
  const order = f.prefer
    ? Prisma.sql`(slug=${f.prefer.slug})*4+ifnull(course=${f.prefer.course},0)*2+(language=${f.prefer.language}) DESC, published DESC`
    : f.course
      ? Prisma.sql`pos`
      : f.q !== undefined || f.slug || f.ids
        ? Prisma.sql`published DESC`
        : Prisma.sql`score,rnd`;
  const score = balance
    ? Prisma.sql`
  4*row_number() over(partition by channelKey order by rnd)
  + 3*row_number() over(partition by slug order by rnd)
  + row_number() over(partition by language order by rnd)
  + row_number() over(partition by era order by rnd)`
    : Prisma.sql`0`;
  const rows = await db.$queryRaw<Lecture[]>`
 WITH candidates AS (
 SELECT v.id AS key,v.channelId as channelKey,v.publishedAt AS published,
 v.publishedAt>${eraStart} AS era,
 s.name AS subject,s.slug,v.language,MIN(p.youtubePlaylistId) AS course,pv.position AS pos,${random} AS rnd
 ${from} LEFT JOIN PlaylistVideo pv ON pv.playlistId=a.playlistId AND pv.videoId=v.id
 WHERE ${conditions(f)} GROUP BY v.id
 ), ranked AS (SELECT *,${score} AS score FROM candidates), ordered AS (SELECT *,row_number() over(order by ${order},key) AS seq FROM ranked)
 SELECT v.youtubeVideoId AS id,v.title,v.thumbnailUrl AS thumb,CAST(v.durationSeconds AS REAL) AS duration,c.name AS channel,
 CAST(v.lastSyncedAt AS REAL)+2592000000.0 AS expires,o.language,o.subject,o.slug,o.course FROM ordered o JOIN Video v ON o.key=v.id JOIN Channel c ON c.id=v.channelId
 ORDER BY o.seq LIMIT ${f.course ? -1 : limit + 1} OFFSET ${offset}`;
  if (f.ids) rows.sort((a, b) => f.ids!.indexOf(a.id) - f.ids!.indexOf(b.id));
  return {
    items: f.course ? rows : rows.slice(0, limit),
    more: !f.course && rows.length > limit,
    seed,
  };
}
export async function courses(f: Filter = {}) {
  const rows = await db.$queryRaw<(Omit<Course, "ids"> & { ids: string })[]>`
 SELECT p.youtubePlaylistId AS id,ifnull(p.editorialTitle,p.title) AS title,c.name AS channel,
 s.name AS subject,p.language,p.thumbnailUrl AS thumb,group_concat(v.youtubeVideoId) AS ids,
 CAST(sum(v.durationSeconds) AS REAL) AS duration FROM Playlist p JOIN Channel c ON p.channelId=c.id
 JOIN PlaylistCategory pc ON pc.playlistId=p.id JOIN Subject s ON pc.subjectId=s.id
 LEFT JOIN Subcategory t ON pc.subcategoryId=t.id JOIN PlaylistVideo pv ON pv.playlistId=p.id
 JOIN Video v ON pv.videoId=v.id AND v.language=p.language AND v.available=1 AND v.embeddable=1
 WHERE p.enabled=1 AND p.lastSyncedAt>${new Date(Date.now() - 30 * 86400000)} AND ${conditions(f)}
 GROUP BY p.id ORDER BY p.id DESC LIMIT ${limit + 1} OFFSET ${((f.page || 1) - 1) * limit}`;
  return {
    items: rows.slice(0, limit).map((r) => ({ ...r, ids: r.ids.split(",") })),
    more: rows.length > limit,
  };
}
