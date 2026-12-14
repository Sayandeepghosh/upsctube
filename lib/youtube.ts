import { z } from "zod";
import { languages } from "./subjects";

export const assignment = z.object({
  subject: z.string().min(1).max(80),
  topic: z.string().max(100).default(""),
  language: z.enum(languages),
  editorialTitle: z.string().trim().max(200).default(""),
  enabled: z.boolean().default(true),
});
export type Assignment = z.infer<typeof assignment>;
export type Kind = "playlist" | "video";
export class ImportError extends Error {}
const videoId = /^[\w-]{11}$/;
export function extract(raw: string, kind: Kind) {
  let id = raw.trim();
  if (!/^[\w-]+$/.test(id)) {
    let url: URL;
    try {
      url = new URL(
        /^(www\.|m\.|music\.)?(youtu\.be|youtube\.com)\//i.test(id)
          ? "https://" + id
          : id,
      );
    } catch {
      throw new ImportError("Invalid YouTube URL.");
    }
    if (
      !["https:", "http:"].includes(url.protocol) ||
      !/^((www\.|m\.|music\.)?youtube\.com|youtu\.be)$/.test(url.hostname) ||
      url.username ||
      url.password ||
      url.port
    )
      throw new ImportError("Use a YouTube URL or ID.");
    id =
      (kind === "playlist"
        ? url.searchParams.get("list")
        : url.hostname === "youtu.be"
          ? url.pathname.slice(1)
          : url.searchParams.get("v") ||
            url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1]) ||
      "";
  }
  if (!(kind === "video" ? videoId : /^[\w-]{12,80}$/).test(id))
    throw new ImportError("Invalid YouTube " + kind + " ID.");
  return id;
}
export function seconds(iso: string) {
  const m = iso.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  return m
    ? m
        .slice(1)
        .reduce(
          (sum, n, i) => sum + Number(n || 0) * [86400, 3600, 60, 1][i],
          0,
        )
    : 0;
}
const snippet = z.object({
  title: z.string(),
  description: z.string().default(""),
  channelId: z.string(),
  channelTitle: z.string(),
  publishedAt: z.string(),
  thumbnails: z.record(z.string(), z.object({ url: z.url() })).default({}),
});
const video = z.object({
  id: z.string().regex(videoId),
  snippet,
  contentDetails: z.object({ duration: z.string() }),
  status: z.object({
    embeddable: z.boolean().optional(),
    privacyStatus: z.string(),
    uploadStatus: z.string().optional(),
  }),
});
export type Detail = z.infer<typeof video>;
export type Info = z.infer<typeof snippet>;
export function image(info: Info) {
  const t = info.thumbnails;
  return (t.medium || t.high || t.standard || t.default || t.maxres)?.url || "";
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function request(path: string, params: Record<string, string>) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key)
    throw new ImportError(
      "Set YOUTUBE_API_KEY on the server and restart before importing.",
    );
  const url =
    "https://www.googleapis.com/youtube/v3/" +
    path +
    "?" +
    new URLSearchParams(params);
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await wait(350 * 2 ** attempt + Math.random() * 150);
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { "X-Goog-Api-Key": key },
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      continue;
    }
    if (res.ok) return res.json();
    const body = await res.json().catch(() => null);
    const reason = body?.error?.errors?.[0]?.reason;
    if (["quotaExceeded", "dailyLimitExceeded"].includes(reason))
      throw new ImportError(
        "YouTube quota exhausted. Retry after the quota resets.",
      );
    if (
      res.status >= 500 ||
      res.status === 429 ||
      reason === "rateLimitExceeded"
    )
      continue;
    const code =
      typeof reason === "string" && /^[a-zA-Z]{1,48}$/.test(reason)
        ? reason
        : "request rejected";
    throw new ImportError(
      "YouTube " +
        res.status +
        " (" +
        code +
        "). Check the ID, public access and API key restrictions.",
    );
  }
  throw new ImportError(
    "YouTube did not respond after four attempts. Try again later.",
  );
}
export async function fetchSource(
  kind: Kind,
  id: string,
  progress: (message: string) => Promise<void>,
  prefetched?: ReadonlyMap<string, Detail>,
) {
  let info: Info | undefined;
  const items = new Map<string, { position: number; reason: string }>();
  let repeats = 0;
  if (kind === "playlist") {
    const data = z
      .object({ items: z.array(z.object({ snippet })) })
      .parse(await request("playlists", { part: "snippet", id }));
    info = data.items[0]?.snippet;
    if (!info)
      throw new ImportError(
        "Playlist missing or private. Check its visibility.",
      );
    let pageToken = "";
    const seen = new Set<string>();
    do {
      if (seen.has(pageToken))
        throw new ImportError("YouTube returned a repeated page token.");
      seen.add(pageToken);
      const page = z
        .object({
          nextPageToken: z.string().optional(),
          items: z.array(
            z.object({
              snippet: z.object({
                title: z.string(),
                position: z.number().int(),
                resourceId: z.object({ videoId: z.string().regex(videoId) }),
              }),
            }),
          ),
        })
        .parse(
          await request("playlistItems", {
            part: "snippet",
            playlistId: id,
            maxResults: "50",
            ...(pageToken ? { pageToken } : {}),
          }),
        );
      for (const { snippet: s } of page.items) {
        const key = s.resourceId.videoId;
        if (items.has(key)) {
          repeats++;
          continue;
        }
        items.set(key, {
          position: s.position,
          reason: /^(private|deleted) video$/i.test(s.title)
            ? s.title
            : "Unavailable",
        });
      }
      pageToken = page.nextPageToken || "";
      await progress("Read " + items.size + " playlist entries");
    } while (pageToken);
  } else
    items.set(id, { position: 0, reason: "Private, deleted or unavailable" });
  const details =
    kind === "video" && prefetched
      ? prefetched
      : await fetchDetails([...items.keys()], progress);
  return { info, items, details, repeats };
}
export async function fetchDetails(
  ids: string[],
  progress?: (message: string) => Promise<void>,
) {
  const details = new Map<string, Detail>();
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const result = z.object({ items: z.array(video) }).parse(
      await request("videos", {
        part: "snippet,contentDetails,status",
        id: batch.join(","),
      }),
    );
    for (const row of result.items) details.set(row.id, row);
    await progress?.(
      "Checked " +
        Math.min(i + 50, ids.length) +
        " of " +
        ids.length +
        " videos",
    );
  }
  return details;
}
