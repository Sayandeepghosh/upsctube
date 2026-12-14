import assert from "node:assert/strict";
import test from "node:test";
import {
  createCatalogue,
  type Entry,
  type Collection,
} from "../site/catalogue";

const lectures: Entry[] = Array.from({ length: 53 }, (_, i) => ({
  id: String(i),
  title: "Lecture " + i,
  subject: "Indian Polity and Governance",
  slug: "polity",
  language: i % 2 ? "Hindi" : "English",
  topic: "parliament",
  channel: "Channel " + (i % 4),
  course: i % 2 ? null : "course",
  duration: 60 * i,
  thumb: "",
  published: i,
  expires: Date.now() + 1000,
  description: i === 4 ? "संसद" : "",
}));
const course: Collection = {
  id: "course",
  title: "Parliament series",
  language: "English",
  subject: "Indian Polity and Governance",
  slug: "polity",
  topic: null,
  duration: 360,
  ids: ["4", "2", "0"],
  channel: "Channel 1",
  thumb: "",
};
const site = createCatalogue({
  entries: [...lectures, lectures[0]],
  collections: [course],
  expires: Date.now() + 1000,
});
test("Pages uses deterministic, deduplicated pagination", async () => {
  const first = await site.lectures({ seed: 92 });
  assert.deepEqual(first, await site.lectures({ seed: 92 }));
  const second = await site.lectures({ seed: 92, page: 2 });
  assert.equal(
    new Set([...first.items, ...second.items].map((v) => v.id)).size,
    48,
  );
  assert.equal((await site.lectures({ min: 30 })).items.length, 23);
});
test("Pages supports topic languages, local search and personal library order", async () => {
  assert.deepEqual(await site.counts({ slug: "polity", topic: "parliament" }), [
    { language: "English", count: 27 },
    { language: "Hindi", count: 26 },
  ]);
  assert.equal((await site.lectures({ q: "संसद" })).items[0].id, "4");
  assert.ok((await site.lectures({ q: "pArLiaMENT sEr" })).items.length);
  assert.deepEqual(
    site.localLookup!(["4", "1", "removed"]).map((v) => v.id),
    ["4", "1"],
  );
  assert.ok(
    (await site.lectures({ slug: "polity", language: "Hindi" })).items.every(
      (v) => v.language === "Hindi",
    ),
  );
});
test("Pages preserves playlist sequence and rejects mismatched watch links", async () => {
  assert.deepEqual(
    (await site.lectures({ course: "course" })).items.map((v) => v.id),
    course.ids,
  );
  assert.deepEqual(
    (await site.lectures({ course: "course", ids: ["1"] })).items,
    [],
  );
  assert.equal((await site.courses({ language: "Hindi" })).items.length, 0);
});
