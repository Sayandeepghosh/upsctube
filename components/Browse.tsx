"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { selectLanguage } from "@/lib/library";
import { useLibrary, update } from "./Library";
export function Languages({
  choices,
  slug,
  selected,
}: {
  choices: { language: string; count: number }[];
  slug: string;
  selected?: string;
}) {
  const saved = useLibrary().languages[slug];
  const path = usePathname(),
    router = useRouter();
  useEffect(() => {
    if (!selected && choices.some((c) => c.language === saved))
      router.replace(path + "?lang=" + saved);
  }, [choices, saved, selected, path, router]);
  return (
    <div className="flex gap-2 flex-wrap my-5">
      {choices.map((c) => (
        <Link
          key={c.language}
          aria-current={selected === c.language ? "true" : undefined}
          className={"btn " + (selected === c.language ? "primary" : "")}
          href={path + "?lang=" + c.language}
          onClick={() => update((s) => selectLanguage(s, slug, c.language))}
        >
          {c.language} <span className="opacity-80">{c.count}</span>
        </Link>
      ))}
    </div>
  );
}
export function Minimum({ minutes }: { minutes: number }) {
  const value = useLibrary().minimum,
    router = useRouter();
  useEffect(() => {
    if (value !== minutes) router.replace("/longs?min=" + value);
  }, [minutes, value, router]);
  return <p className="mt-2">Lectures of {value} minutes or longer</p>;
}
export function Refresh() {
  const router = useRouter();
  return (
    <button
      className="btn"
      onClick={() =>
        router.replace("/?seed=" + Math.floor(Math.random() * 10000000))
      }
    >
      <RefreshCw />
      Shuffle
    </button>
  );
}
export function Pages({
  more,
  seed,
  param = "page",
}: {
  more: boolean;
  seed?: number;
  param?: string;
}) {
  const q = useSearchParams(),
    path = usePathname();
  const page = Number(q.get(param)) || 1;
  function url(value: number) {
    const args = new URLSearchParams(q);
    args.set(param, String(value));
    if (seed) args.set("seed", String(seed));
    return path + "?" + args;
  }
  if (!more && page <= 1) return null;
  return (
    <div className="flex gap-3 items-center justify-center mt-7">
      {page > 1 && (
        <Link className="btn" href={url(page - 1)}>
          Previous
        </Link>
      )}
      <span className="muted">Page {page}</span>
      {more && (
        <Link className="btn" href={url(page + 1)}>
          Next
        </Link>
      )}
    </div>
  );
}
