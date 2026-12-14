import test from "node:test";
import assert from "node:assert/strict";
import { initial, inProgressIds, progress, read, save } from "../lib/library";
import { buildSuggestions } from "../lib/suggestions";
import { subjects } from "../lib/subjects";
import manifest from "../catalogue.json";

test("Keep Watching restores partial lectures in recency order and excludes completed ones", () => {
  const storage = new Map<string, string>();
  const store = {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storage.set(k, v);
    },
  };
  const state = progress(initial, "a", 34);
  state.history.a.at = 1;
  save(store, () =>
    progress(progress(progress(state, "b", 22), "c", 0), "d", 0, true),
  );
  assert.deepEqual(inProgressIds(read(store)), ["b", "a"]);
  assert.equal(read(store).history.a.seconds, 34);
  save(store, (s) => progress(s, "b", 0, true));
  assert.deepEqual(inProgressIds(read(store)), ["a"]);
});
test("suggestions link to populated topics, channels and unique videos", () => {
  const row = {
    slug: "polity",
    topic: "fundamental-rights",
    title: "Fundamental Rights lecture",
    channel: "भारत IAS",
    id: "a",
  };
  const suggest = buildSuggestions([row, row]);
  assert.deepEqual(
    suggest("fUnd RI").map((r) => r.href),
    ["/categories/polity/fundamental-rights", "/watch/a"],
  );
  assert.equal(suggest("भारत")[0].kind, "channel");
  assert.deepEqual(suggest(""), [
    {
      label: "Indian Polity and Governance",
      href: "/categories/polity",
      kind: "category",
      detail: "Subject",
    },
  ]);
  assert.deepEqual(suggest("absent"), []);
});
test("every published syllabus topic has assigned sources", () => {
  const coverage = new Set(
    [...manifest.playlists, ...manifest.videos, ...manifest.overrides].map(
      (v) => v.subject + "/" + ("topic" in v ? v.topic : ""),
    ),
  );
  for (const s of subjects)
    for (const t of s.topics)
      assert.ok(coverage.has(s.slug + "/" + t.slug), s.slug + "/" + t.slug);
});
