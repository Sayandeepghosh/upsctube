import "dotenv/config";
import {
  mkdir,
  readFile,
  writeFile,
  copyFile,
  readdir,
} from "node:fs/promises";
import path from "node:path";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { build } from "esbuild";
import { db } from "../lib/db";
import { courses } from "../lib/catalogue";
import { subjects } from "../lib/subjects";
import manifest from "../app/manifest";
import type { Entry, Collection, Snapshot } from "../site/catalogue";

const read = (file: string) => readFile(file, "utf8");
const out = (file: string, value: string) => writeFile("dist/" + file, value);
async function exportCatalogue(): Promise<Snapshot> {
  const cutoff = new Date(Date.now() - 30 * 86400000);
  const entries = await db.$queryRaw<Entry[]>`
 SELECT DISTINCT v.youtubeVideoId AS id,v.title,v.description,v.thumbnailUrl AS thumb,
 CAST(v.durationSeconds AS REAL) AS duration,c.name AS channel,v.language,s.name AS subject,
 s.slug,t.slug AS topic,p.youtubePlaylistId AS course, CAST(v.publishedAt AS REAL) AS published,
 CAST(min(v.lastSyncedAt,coalesce(p.lastSyncedAt,v.lastSyncedAt)) AS REAL)+2592000000.0 AS expires
 FROM Classification a JOIN Video v ON a.videoId=v.id JOIN Channel c ON c.id=v.channelId
 JOIN Subject s ON s.id=a.subjectId LEFT JOIN Subcategory t ON t.id=a.subcategoryId
 LEFT JOIN Playlist p ON p.id=a.playlistId
 WHERE v.lastSyncedAt>${cutoff} AND (p.id IS NULL OR p.lastSyncedAt>${cutoff}) ORDER BY v.id`;
  if (!entries.length)
    throw Error("No available lectures. Refusing to publish an empty site.");
  const covered = new Set(
    entries.filter((v) => v.duration > 0).map((v) => v.slug + "/" + v.topic),
  );
  const missing = subjects
    .flatMap((s) => s.topics.map((t) => s.slug + "/" + t.slug))
    .filter((key) => !covered.has(key));
  if (missing.length) throw Error("Missing lectures in " + missing.join(", "));
  const collections: Collection[] = [];
  for (let page = 1; ; page++) {
    const result = await courses({ page });
    for (const item of result.items) {
      const course = await db.playlist.findUniqueOrThrow({
        where: { youtubePlaylistId: item.id },
        select: {
          category: {
            select: {
              subject: { select: { slug: true } },
              subcategory: { select: { slug: true } },
            },
          },
          entries: {
            orderBy: { position: "asc" },
            select: { video: { select: { youtubeVideoId: true } } },
          },
        },
      });
      const ids = new Set(item.ids);
      const order = course.entries
        .map((e) => e.video.youtubeVideoId)
        .filter((id) => ids.has(id));
      collections.push({
        ...item,
        ids: order,
        slug: course.category!.subject.slug,
        topic: course.category!.subcategory?.slug ?? null,
      });
    }
    if (!result.more) break;
  }
  const visible = new Set(entries.map((v) => v.id));
  if (collections.some((c) => c.ids.some((id) => !visible.has(id))))
    throw Error("Unresolved course membership");
  const expires = entries.reduce(
    (acc, v) => Math.min(acc, v.expires),
    Infinity,
  );
  if (!Number.isFinite(expires) || expires <= Date.now())
    throw Error("Stale catalogue");
  console.log(
    visible.size,
    "published lectures,",
    collections.length,
    "courses",
  );
  return { entries, collections, expires };
}
async function run() {
  await mkdir("dist", { recursive: true });
  const bundle = await build({
    entryPoints: ["site/index.tsx"],
    bundle: true,
    minify: true,
    format: "esm",
    platform: "browser",
    jsx: "automatic",
    target: "es2022",
    outfile: "dist/app.js",
    legalComments: "eof",
    metafile: true,
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.NEXT_PUBLIC_STATIC_PAGES": "true",
    },
    alias: {
      "next/link": "./site/navigation.tsx",
      "next/navigation": "./site/navigation.tsx",
    },
  });
  if (
    Object.keys(bundle.metafile.inputs).some((file) =>
      /lib\/(db|importer|auth|youtube)\.ts|@prisma\//.test(file),
    )
  )
    throw Error("Server code in public bundle");
  const css = await postcss([tailwind({ optimize: true })]).process(
    await read("app/globals.css"),
    { from: path.resolve("app/globals.css") },
  );
  await out(
    "app.css",
    css.css +
      "\n" +
      (await read("app/cards.css")) +
      '\n@font-face{font-family:"Inter Variable";font-style:normal;font-weight:100 900;font-display:swap;src:url(./inter.woff2) format("woff2")}',
  );
  await copyFile(
    "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
    "dist/inter.woff2",
  );
  await copyFile(
    "node_modules/@fontsource-variable/inter/LICENSE",
    "dist/inter-license.txt",
  );
  for (const asset of ["mark.svg", "shelf.svg", "icon-192.png", "icon-512.png"])
    await copyFile("public/" + asset, "dist/" + asset);
  await copyFile("site/index.html", "dist/index.html");
  await out(
    "offline.html",
    (await read("public/offline.html")).replaceAll('="/', '="./'),
  );
  await out(
    "offline.js",
    (await read("public/offline.js")).replace('"/watch/"', '"./#/watch/"'),
  );
  await copyFile("public/sw.js", "dist/sw.js");
  const m = manifest();
  await out(
    "manifest.webmanifest",
    JSON.stringify({
      ...m,
      start_url: "./",
      scope: "./",
      icons: m.icons?.map((icon) => ({ ...icon, src: "." + icon.src })),
    }),
  );
  await out("catalogue.json", JSON.stringify(await exportCatalogue()));
  for (const filename of await readdir("dist")) {
    if (
      !/^(?:index\.html|app\.(?:css|js)|catalogue\.json|inter(?:-license\.txt|\.woff2)|(?:mark|shelf)\.svg|icon-(?:192|512)\.png|manifest\.webmanifest|offline\.(?:html|js)|sw\.js)$/.test(
        filename,
      )
    )
      throw Error("Unexpected public file " + filename);
    const bytes = await readFile("dist/" + filename);
    for (const value of [
      process.env.ADMIN_PASSWORD,
      process.env.YOUTUBE_API_KEY,
    ])
      if (value && value.length >= 8 && bytes.includes(value))
        throw Error("Private value in deployment artifact");
  }
}
run().finally(() => db.$disconnect());
