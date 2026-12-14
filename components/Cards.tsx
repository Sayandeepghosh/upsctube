"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  Clock3,
  CheckCircle2,
  ThumbsUp,
  EllipsisVertical,
  ExternalLink,
  ListVideo,
  Share2,
  Play,
} from "lucide-react";
import type { Lecture, Course } from "@/lib/catalogue";
import { formatTime, href } from "@/lib/subjects";
import { useLibrary, update } from "./Library";
import { progress, toggle, historyIds, type Library } from "@/lib/library";

export function Actions({ v, menu = false }: { v: Lecture; menu?: boolean }) {
  const s = useLibrary(),
    id = v.id;
  useEffect(() => {
    if (!menu) remember([v]);
  }, [menu, v]);
  return (
    <>
      {(["liked", "later", "done"] as const).map((k) => {
        const on =
          k === "done" ? s.history[id]?.done || false : s[k].includes(id);
        const label =
          k === "liked"
            ? on
              ? "Liked"
              : "Like"
            : k === "later"
              ? on
                ? "Saved to Watch Later"
                : "Watch Later"
              : on
                ? "Watched"
                : "Mark as watched";
        const Icon =
          k === "liked" ? ThumbsUp : k === "later" ? Clock3 : CheckCircle2;
        return (
          <button
            aria-pressed={on}
            key={k}
            className={"btn " + (on ? "active" : "")}
            onClick={() =>
              update((l) =>
                k === "done" ? progress(l, id, 0, !on) : toggle(l, k, id),
              )
            }
          >
            <Icon />
            {label}
          </button>
        );
      })}
      {menu && v.course && (
        <a
          className="btn"
          target="_blank"
          rel="noreferrer"
          href={"https://www.youtube.com/playlist?list=" + v.course}
        >
          <ListVideo />
          Original playlist
        </a>
      )}
      <a
        className="btn"
        target="_blank"
        rel="noreferrer"
        href={"https://www.youtube.com/watch?v=" + id}
      >
        <ExternalLink />
        Open on YouTube
      </a>
      {menu && (
        <button
          className="btn"
          onClick={async () => {
            const url = process.env.NEXT_PUBLIC_STATIC_PAGES
              ? location.origin + location.pathname + "#" + href(v)
              : location.origin + href(v);
            if (navigator.share)
              await navigator.share({ title: v.title, url }).catch(() => {});
            else prompt("Copy lecture link", url);
          }}
        >
          <Share2 />
          Share
        </button>
      )}
    </>
  );
}
export function remember(items: Lecture[]) {
  try {
    const now = Date.now();
    const saved = JSON.parse(localStorage.getItem("up:titles") || "{}");
    const valid = (t: { until: number }) => t.until > now;
    for (const id in saved) if (!valid(saved[id])) delete saved[id];
    for (const v of items)
      saved[v.id] = {
        title: v.title,
        channel: v.channel,
        until: Math.min(now + 86400000, v.expires),
      };
    localStorage.setItem("up:titles", JSON.stringify(saved));
  } catch {}
}
export function Thumb({ v }: { v: Lecture }) {
  const state = useLibrary().history[v.id];
  return (
    <div className="thumb">
      {v.thumb && <img alt="" loading="lazy" src={v.thumb} />}
      <span>{formatTime(v.duration)}</span>
      {state && (
        <i
          style={{
            width:
              (state.done
                ? 100
                : Math.min(
                    100,
                    (state.seconds / Math.max(1, v.duration)) * 100,
                  )) + "%",
          }}
        />
      )}
    </div>
  );
}
function VideoCard({
  v,
  history,
  resume,
}: {
  v: Lecture;
  history?: boolean;
  resume?: boolean;
}) {
  const lib = useLibrary(),
    [open, set] = useState(false),
    box = useRef<HTMLDivElement>(null);
  const saved = lib.later.includes(v.id);
  useEffect(() => {
    if (!open) return;
    function close(e: Event) {
      if (!box.current?.contains(e.target as Node)) set(false);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") set(false);
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <article className="video group relative min-w-0">
      <Link href={href(v)}>
        <Thumb v={v} />
        <h3 className="line-clamp-2 mr-7 mt-3">{v.title}</h3>
        {resume && lib.history[v.id] && (
          <div className="accent flex items-center gap-1 mt-2 text-sm font-semibold">
            <Play size={14} />
            Resume at {formatTime(lib.history[v.id].seconds)}
          </div>
        )}
      </Link>
      <button
        aria-label={saved ? "Remove from Watch Later" : "Watch Later"}
        aria-pressed={saved}
        className="save"
        onClick={() => update((s) => toggle(s, "later", v.id))}
      >
        {saved ? <CheckCircle2 /> : <Clock3 />}
      </button>
      <div ref={box} className="relative">
        <button
          aria-label="Lecture options"
          aria-expanded={open}
          className="icon dots"
          onClick={() => set(!open)}
        >
          <EllipsisVertical />
        </button>
        {open && (
          <div className="options" onClick={() => set(false)}>
            <Actions v={v} menu />
          </div>
        )}
      </div>
      <p className="text-[13px] mt-1.5">{v.channel}</p>
      <p className="text-[13px]">
        {v.subject} · {v.language}
      </p>
      {history && lib.history[v.id] && (
        <p className="text-xs">
          {new Date(lib.history[v.id].at).toLocaleString()}
        </p>
      )}
    </article>
  );
}
export function Videos({
  items,
  history,
  resume,
}: {
  items: Lecture[];
  history?: boolean;
  resume?: boolean;
}) {
  useEffect(() => remember(items), [items]);
  return (
    <div className="cards">
      {items.map((v) => (
        <VideoCard key={v.id} v={v} history={history} resume={resume} />
      ))}
    </div>
  );
}
export function completion(ids: string[], lib: Library) {
  return Math.round(
    (ids.filter((id) => lib.history[id]?.done).length /
      Math.max(1, ids.length)) *
      100,
  );
}
export function Courses({ items }: { items: Course[] }) {
  const lib = useLibrary();
  return (
    <div className="cards">
      {items.map((c) => (
        <Link key={c.id} href={"/playlists/" + c.id}>
          <div className="thumb">
            {c.thumb && <img src={c.thumb} alt="" loading="lazy" />}
            <span>
              <ListVideo size={16} />
              {c.ids.length} lectures · {formatTime(c.duration)}
            </span>
          </div>
          <h3 className="mt-3">{c.title}</h3>
          <p className="text-[13px] mt-1">{c.channel}</p>
          <p className="text-[13px]">
            {c.subject} · {c.language}
          </p>
          <p className="text-xs mt-1">{completion(c.ids, lib)}% complete</p>
        </Link>
      ))}
    </div>
  );
}
export function Queue({
  course,
  items,
  current,
}: {
  course: Course;
  items: Lecture[];
  current?: string;
}) {
  const lib = useLibrary();
  const last = historyIds(lib).find((id) => course.ids.includes(id));
  const index = items.findIndex((v) => v.id === last);
  const resume =
    items[index + (last && lib.history[last].done ? 1 : 0)] || items[0];
  useEffect(() => remember(items.slice(0, 25)), [items]);
  return (
    <div className={current ? "panel" : "max-w-4xl"}>
      <Link href={"/playlists/" + course.id}>
        {current ? <h2>{course.title}</h2> : <h1>{course.title}</h1>}
      </Link>
      <p className="mt-2">
        {course.channel} · {course.subject} · {course.language}
      </p>
      <div className="line my-4">
        <p>
          {items.length} lectures · {completion(course.ids, lib)}% complete
        </p>
        {!current && resume && (
          <Link className="btn primary" href={href(resume, course.id)}>
            <Play />
            {last ? "Continue" : "Start course"}
          </Link>
        )}
      </div>
      <div className={current ? "max-h-[60vh] overflow-y-auto" : ""}>
        {items.map((v, i) => (
          <Link
            key={v.id}
            aria-current={current === v.id ? "step" : undefined}
            className="queue"
            href={href(v, course.id)}
          >
            {lib.history[v.id]?.done ? (
              <CheckCircle2 size={15} className="accent" />
            ) : (
              <span>{i + 1}</span>
            )}
            <Thumb v={v} />
            <div>
              <b className="line-clamp-2">{v.title}</b>
              <p className="text-xs mt-1">{v.channel}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
