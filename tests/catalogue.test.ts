import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { db } from "../lib/db";
import { seed } from "../scripts/seed";
import { lectures, courses, counts } from "../lib/catalogue";
import { assignment, extract, seconds } from "../lib/youtube";
import { synchronize, manage, expire } from "../lib/importer";
import { POST } from "../app/api/admin/route";
import { authorize } from "../lib/auth";
import {
  historyIds,
  initial,
  progress,
  read,
  save,
  selectLanguage,
  toggle,
} from "../lib/library";
const folder = mkdtempSync(join(tmpdir(), "upsctube-"));
const file = join(folder, "tests.db");
process.env.DATABASE_URL = "file:" + file.replaceAll("\\", "/");
process.env.YOUTUBE_API_KEY = "mocked";
const oldFetch = global.fetch;
const english = assignment.parse({
  subject: "polity",
  topic: "parliament",
  language: "English",
});
const hindi = assignment.parse({ ...english, language: "Hindi" });
const course = "PL_TEST_ENGLISH",
  other = "PL_TEST_HINDI";
const id = (n: number) => "test" + String(n).padStart(7, "0");
let requests = 0,
  quota = false;
before(async () => {
  const sql = new DatabaseSync(file);
  for (const name of ["202612140001_initial", "202612140002_search"])
    sql.exec(
      readFileSync("prisma/migrations/" + name + "/migration.sql", "utf8"),
    );
  sql.close();
  const dbs = await db.$queryRaw<{ file: string }[]>`PRAGMA database_list`;
  assert.equal(
    dbs[0].file.replaceAll("\\", "/").toLowerCase(),
    file.replaceAll("\\", "/").toLowerCase(),
  );
  await seed();
  global.fetch = async (input, init) => {
    requests++;
    const url = new URL(String(input)),
      q = url.searchParams;
    assert.equal(new Headers(init?.headers).get("x-goog-api-key"), "mocked");
    if (quota)
      return Response.json(
        { error: { errors: [{ reason: "quotaExceeded" }] } },
        { status: 403 },
      );
    const snippet = {
      title: "Test Course",
      channelTitle: "Fixture Academy",
      channelId: "mock",
      publishedAt: "2025-02-14T00:00:00Z",
    };
    if (url.pathname.endsWith("/playlists"))
      return Response.json({ items: [{ snippet }] });
    if (url.pathname.endsWith("/playlistItems")) {
      const hi = q.get("playlistId") === other;
      const page = !!q.get("pageToken");
      const items = (
        hi
          ? [101, 102]
          : page
            ? [51, 52, 53, 1]
            : Array.from({ length: 50 }, (_, i) => i + 1)
      ).map((n, i) => ({
        snippet: {
          title: n === 52 ? "Private video" : "Item",
          resourceId: { videoId: id(n) },
          position: page ? 50 + i : i,
        },
      }));
      return Response.json({
        items,
        nextPageToken: hi || page ? undefined : "more",
      });
    }
    const batch = q.get("id")!.split(",");
    assert.ok(batch.length <= 50);
    return Response.json({
      items: batch
        .reverse()
        .filter((key) => key !== id(52))
        .map((key) => ({
          id: key,
          snippet: {
            ...snippet,
            title:
              key === id(101)
                ? "संविधान और संसद"
                : key === id(1)
                  ? "Fundamental Rights"
                  : "Mock Lecture " + key,
          },
          contentDetails: { duration: key === id(2) ? "PT22M" : "PT1H2M5S" },
          status: {
            embeddable: key !== id(53),
            privacyStatus: key === id(199) ? "unlisted" : "public",
          },
        })),
    });
  };
});
after(async () => {
  global.fetch = oldFetch;
  await db.$disconnect();
  rmSync(folder, { recursive: true, force: true });
});
test("URL parsing, ID validation and durations", () => {
  for (const url of [
    course,
    "https://youtube.com/playlist?list=" + course,
    "https://m.youtube.com/watch?v=" + id(2) + "&list=" + course,
  ])
    assert.equal(extract(url, "playlist"), course);
  assert.equal(extract("https://youtu.be/" + id(9) + "?t=3", "video"), id(9));
  for (const url of [
    "bad",
    "https://fakeyoutube.com/?list=" + course,
    "https://youtube.com.example.org/?list=" + course,
  ])
    assert.throws(() => extract(url, "playlist"));
  assert.equal(seconds("P1DT2H3M4S"), 93784);
});
test("playlist pagination, batching, deduplication, availability and original order", async () => {
  const log = await synchronize("playlist", course, english);
  assert.equal(log.errorMessage, null);
  assert.equal(requests, 5);
  assert.equal(log.videosAdded, 53);
  assert.equal(log.duplicates, 1);
  assert.equal(log.unavailable, 2);
  const result = await lectures({ course });
  assert.equal(result.items.length, 51);
  assert.deepEqual(
    result.items.map((x) => x.id),
    Array.from({ length: 51 }, (_, i) => id(i + 1)),
  );
  assert.equal(result.items[0].duration, 3725);
  assert.ok(result.items[0].expires > Date.now());
  assert.equal((await synchronize("playlist", course)).videosAdded, 0);
  assert.equal(await db.video.count(), 53);
});
test("subject and nested topic classification, language isolation and course filtering", async () => {
  await synchronize("playlist", other, hindi);
  assert.deepEqual(await counts({ slug: "polity", topic: "parliament" }), [
    { language: "English", count: 51 },
    { language: "Hindi", count: 2 },
  ]);
  for (const language of ["English", "Hindi"]) {
    const feed = await lectures({ slug: "polity", language });
    assert.ok(
      feed.items.length > 0 &&
        feed.items.every((x) => x.language === language && x.slug === "polity"),
    );
    assert.equal((await courses({ slug: "polity", language })).items.length, 1);
  }
  assert.deepEqual(await counts({ slug: "polity", topic: "judiciary" }), []);
  assert.equal((await lectures({ language: "Hinglish" })).items.length, 0);
  assert.equal(
    (await synchronize("video", id(105), { ...english, topic: "bad" })).status,
    "Failed",
  );
  assert.equal(await db.video.count(), 55);
});
test("mixed feed is stable across pages, deduplicated and reorders with a new seed", async () => {
  const pages = async (seed: number) =>
    Promise.all([1, 2, 3].map((page) => lectures({ page, seed }))).then((p) =>
      p.flatMap((x) => x.items.map((v) => v.id)),
    );
  const a = await pages(41);
  assert.equal(new Set(a).size, 53);
  assert.deepEqual(await pages(41), a);
  assert.notDeepEqual(await pages(42), a);
  assert.equal((await lectures({ min: 30, course })).items.length, 50);
  assert.ok(
    (await lectures({ ids: [id(101), id(1)] })).items.every(
      (x) => x.channel === "Fixture Academy",
    ),
  );
});
test("English, Devanagari, course, channel and topic FTS", async () => {
  for (const [q, key] of [
    ["fUndAMENtal ri", 1],
    ["संविधान", 101],
    ["संसद", 101],
  ] as const)
    assert.equal((await lectures({ q })).items[0].id, id(Number(key)));
  for (const q of ["test course", "fixture", "parliament", "polity"])
    assert.equal((await lectures({ q })).items.length, 24);
  assert.deepEqual((await lectures({ q: '"* !' })).items, []);
});
test("quota failures leave the existing course intact", async () => {
  quota = true;
  const result = await synchronize("playlist", course);
  quota = false;
  assert.match(result.errorMessage!, /quota/);
  assert.equal((await lectures({ course })).items.length, 51);
});
test("one lecture can be shared across courses without duplicating the feed", async () => {
  const second = "PL_TEST_SHARED";
  await synchronize("playlist", second, {
    ...english,
    subject: "ncert",
    topic: "civics",
  });
  assert.equal((await courses({ slug: "ncert" })).items[0].ids.length, 51);
  assert.equal(await db.video.count(), 55);
  assert.equal((await lectures({ ids: [id(2)] })).items.length, 1);
  const v = (await lectures({ course: second, ids: [id(2)] })).items[0];
  assert.equal(v.course, second);
  const related = await lectures({ prefer: v, exclude: v.id });
  assert.ok(related.items.length && !related.items.some((x) => x.id === v.id));
  await manage("playlist", second);
  assert.equal((await lectures({ course })).items.length, 51);
});
test("manual edits persist after sync, disable and removal hide inherited lectures", async () => {
  await manage("video", id(1), { ...english, language: "Hinglish" });
  await synchronize("playlist", course);
  assert.equal((await lectures({ language: "Hinglish" })).items.length, 1);
  await manage("playlist", course, { ...english, enabled: false });
  assert.equal((await lectures()).items.length, 2);
  await synchronize("video", id(101), hindi);
  await manage("playlist", other);
  assert.equal((await lectures()).items.length, 1);
  await db.video.updateMany({ data: { lastSyncedAt: new Date(0) } });
  await expire();
  assert.equal((await lectures()).items.length, 0);
});
test("independent subject preferences and saved library survive reload", () => {
  const entries = new Map<string, string>();
  const store = {
    getItem: (k: string) => entries.get(k) ?? null,
    setItem: (k: string, v: string) => entries.set(k, v),
  };
  save(store, (l) => selectLanguage(l, "polity", "Hindi"));
  save(store, (l) => selectLanguage(l, "ancient-history", "English"));
  assert.deepEqual(read(store).languages, {
    polity: "Hindi",
    "ancient-history": "English",
  });
  for (const key of ["later", "liked"] as const) {
    save(store, (l) => toggle(l, key, id(2)));
    assert.deepEqual(read(store)[key], [id(2)]);
    save(store, (l) => toggle(l, key, id(2)));
    assert.deepEqual(read(store)[key], []);
  }
  save(store, (l) => progress(l, id(3), 72));
  assert.equal(read(store).history[id(3)].seconds, 72);
  assert.deepEqual(historyIds(read(store)), [id(3)]);
  save(store, (l) => progress(l, id(3), 0, true));
  assert.equal(read(store).history[id(3)].done, true);
  assert.deepEqual(initial.history, {});
});
test("unlisted videos stay out of public discovery even when embeddable", async () => {
  const result = await synchronize("video", id(199), english);
  assert.equal(result.unavailable, 1);
  const row = await db.video.findUniqueOrThrow({
    where: { youtubeVideoId: id(199) },
  });
  assert.equal(row.reason, "Unlisted video");
  assert.equal(row.title, "");
  assert.deepEqual((await lectures({ ids: [id(199)] })).items, []);
});
test("administrator authorization fails closed", async () => {
  const req = (password: string, site = "same-origin") =>
    new Request("http://localhost/api/admin", {
      method: "POST",
      headers: {
        authorization: "Bearer " + password,
        "Content-Type": "application/json",
        "Sec-Fetch-Site": site,
      },
    });
  delete process.env.ADMIN_PASSWORD;
  assert.equal(authorize(req("test")), 503);
  process.env.ADMIN_PASSWORD = "test";
  assert.equal(authorize(req("wrong")), 401);
  assert.equal(authorize(req("test", "cross-site")), 403);
  assert.equal(authorize(req("test")), 200);
  assert.equal((await POST(req("wrong"))).status, 401);
  const request = new Request("http://localhost/api/admin", {
    method: "POST",
    headers: req("test").headers,
    body: JSON.stringify({ action: "read" }),
  });
  assert.equal((await POST(request)).status, 200);
});
