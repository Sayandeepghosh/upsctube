import { subjectBySlug } from "./subjects";

export type SearchRow = {
  id: string;
  title: string;
  channel: string;
  slug: string;
  topic: string | null;
};
export type Suggestion = {
  label: string;
  detail: string;
  href: string;
  kind: "category" | "video" | "channel";
};
function words(text: string) {
  return (
    text
      .normalize()
      .toLowerCase()
      .match(/[\p{L}\p{N}\p{M}]+/gu) ?? []
  );
}
export function buildSuggestions(rows: SearchRow[]) {
  const items = new Map<string, Suggestion>();
  function add(item: Suggestion) {
    if (!items.has(item.href)) items.set(item.href, item);
  }
  for (const v of rows) {
    const subject = subjectBySlug(v.slug);
    if (!subject) continue;
    const href = "/categories/" + v.slug;
    add({ label: subject.name, detail: "Subject", href, kind: "category" });
    const topic = subject.topics.find((t) => t.slug === v.topic);
    if (topic)
      add({
        label: topic.name,
        detail: subject.name,
        href: href + "/" + topic.slug,
        kind: "category",
      });
    add({
      label: v.title,
      detail: v.channel,
      href: "/watch/" + v.id,
      kind: "video",
    });
    add({
      label: v.channel,
      detail: "Channel",
      href: "/search?q=" + encodeURIComponent(v.channel),
      kind: "channel",
    });
  }
  const index = [...items.values()].map((item) => ({
    item,
    tokens: words(item.label),
  }));
  return (query: string) => {
    const terms = words(query);
    if (!terms.length)
      return index
        .filter((r) => r.item.detail === "Subject")
        .slice(0, 6)
        .map((r) => r.item);
    return index
      .filter((r) => terms.every((t) => r.tokens.some((w) => w.startsWith(t))))
      .map(({ item, tokens }) => ({
        item,
        rank:
          (tokens.join(" ").startsWith(terms.join(" ")) ? 0 : 2) +
          (item.kind === "video" ? 1 : 0),
      }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 7)
      .map((r) => r.item);
  };
}
