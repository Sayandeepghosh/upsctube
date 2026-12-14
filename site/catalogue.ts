import type { Catalogue } from "../components/Catalogue";
import type { Lecture, Course, Filter } from "../lib/catalogue";
import { languages, subjectBySlug } from "../lib/subjects";

export type Entry = Lecture & {
  topic: string | null;
  published: number;
  description: string;
};
export type Collection = Course & { slug: string; topic: string | null };
export type Snapshot = {
  entries: Entry[];
  collections: Collection[];
  expires: number;
};
const matches = (
  entry: { slug: string; topic: string | null; language: string },
  f: Filter,
) =>
  (!f.slug || f.slug === entry.slug) &&
  (!f.topic || f.topic === entry.topic) &&
  (!f.language || f.language === entry.language);
function paginate<T>(rows: T[], page = 1) {
  const start = (page - 1) * 24;
  return {
    items: rows.slice(start, start + 24),
    more: rows.length > start + 24,
  };
}
function hash(id: string, seed: number) {
  let h = seed | 0;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}
function balance(items: Entry[], seed: number) {
  const groups = new Map<string, number>();
  function next(k: string) {
    const n = groups.get(k) || 0;
    groups.set(k, n + 1);
    return n;
  }
  return items
    .map((item) => ({ item, key: hash(item.id, seed) }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => ({
      item,
      score:
        4 * next("channel:" + item.channel) +
        3 * next("subject:" + item.slug) +
        next("language:" + item.language) +
        next("year:" + Math.floor(item.published / 31557600000)),
    }))
    .sort((a, b) => a.score - b.score)
    .map((r) => r.item);
}
const tokens = (s: string) =>
  s
    .normalize()
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+/gu) || [];

export function createCatalogue(snapshot: Snapshot): Catalogue {
  const { entries, collections } = snapshot;
  const unique = new Map<string, Entry>(),
    index = new Map<string, string>();
  const byCourse = new Map(collections.map((c) => [c.id, c]));
  const topics = new Map<string, string>();
  for (const v of entries) {
    if (!unique.has(v.id)) unique.set(v.id, v);
    const topic =
      subjectBySlug(v.slug)?.topics.find((t) => t.slug === v.topic)?.name || "";
    topics.set(
      v.id,
      [
        topics.get(v.id),
        v.subject,
        topic,
        v.course && byCourse.get(v.course)?.title,
      ].join(" "),
    );
  }
  const all = [...unique.values()];
  function lookup(ids: string[]) {
    return ids.flatMap((id) => {
      const v = unique.get(id);
      return v ? [v] : [];
    });
  }
  function filter(f: Filter) {
    if (f.course) {
      const c = byCourse.get(f.course);
      if (!c) return [];
      return lookup(c.ids)
        .filter((v) => !f.ids || f.ids.includes(v.id))
        .map((v) => ({ ...v, course: c.id }));
    }
    if (f.ids) return lookup(f.ids);
    const rows =
      f.slug || f.topic || f.language
        ? [
            ...new Map(
              entries.filter((v) => matches(v, f)).map((v) => [v.id, v]),
            ).values(),
          ]
        : all;
    if (f.q !== undefined) {
      const terms = tokens(f.q).slice(0, 18);
      if (!terms.length) return [];
      return rows.filter((v) => {
        if (!index.has(v.id))
          index.set(
            v.id,
            " " +
              tokens(
                [v.title, v.channel, topics.get(v.id), v.description].join(" "),
              ).join(" "),
          );
        return terms.every((t) => index.get(v.id)!.includes(" " + t));
      });
    }
    return rows.filter(
      (v) => v.id !== f.exclude && (!f.min || v.duration >= f.min * 60),
    );
  }
  return {
    localLookup: lookup,
    async description(id) {
      return unique.get(id)?.description;
    },
    async counts(f) {
      const rows = filter(f);
      return languages
        .map((language) => ({
          language,
          count: rows.filter((x) => x.language === language).length,
        }))
        .filter((r) => r.count);
    },
    async courses(f = {}) {
      return paginate(
        collections.filter(
          (c) => matches(c, f) && (!f.course || c.id === f.course),
        ),
        f.page,
      );
    },
    async lectures(f = {}) {
      const seed = f.seed ?? Math.floor(Date.now() / 21600000);
      let items = filter(f);
      if (f.course) return { items, more: false, seed };
      if (f.prefer) {
        const p = f.prefer;
        const score = (v: Entry) =>
          4 * Number(v.slug === p.slug) +
          2 * Number(!!p.course && v.course === p.course) +
          Number(v.language === p.language);
        items.sort((a, b) => score(b) - score(a) || b.published - a.published);
      } else if (f.slug || f.q !== undefined)
        items.sort((a, b) => b.published - a.published);
      else if (!f.ids) items = balance(items, seed);
      return { ...paginate(items, f.page), seed };
    },
  };
}
