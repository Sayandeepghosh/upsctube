"use client";
import { useState, useRef } from "react";
import { LockKeyhole, RefreshCw, Plus, LogOut } from "lucide-react";
import { languages, subjects, subjectBySlug } from "@/lib/subjects";
import type { Assignment, Kind } from "@/lib/youtube";
type Source = { kind: Kind; id: string };
type Row = Assignment & {
  id: string;
  title: string;
  details: string;
  date: string;
};
type Log = {
  id: number;
  status: string;
  source: string;
  startedAt: string;
  errorMessage: string | null;
  videosAdded: number;
  videosUpdated: number;
  duplicates: number;
  unavailable: number;
};
type Report = { rows: Row[]; more: boolean; logs: Log[]; configured: boolean };
const start = {
  subject: "polity",
  language: "English",
  topic: "",
  editorialTitle: "",
  enabled: true,
} satisfies Assignment;
const when = (date: string) => new Date(date).toLocaleString();
export default function Admin() {
  const pass = useRef(""),
    [report, set] = useState<Report>(),
    [message, say] = useState(""),
    [busy, lock] = useState(false);
  const [kind, choose] = useState<Kind>("playlist"),
    [editing, edit] = useState(""),
    [data, change] = useState<Assignment>(start),
    [urls, write] = useState("");
  const [page, go] = useState(0),
    [filter, find] = useState(""),
    [unavailable, flag] = useState(false);
  async function call<T>(body: object) {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + encodeURIComponent(pass.current),
      },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Request failed.");
    return json as T;
  }
  async function run(task: () => Promise<void>) {
    lock(true);
    say("");
    try {
      await task();
    } catch (e) {
      say(e instanceof Error ? e.message : "Unable to connect.");
    } finally {
      lock(false);
    }
  }
  async function refresh(p = page, k = kind, f = filter, u = unavailable) {
    const r = await call<Report>({
      action: "read",
      kind: k,
      page: p,
      filter: f,
      unavailable: u,
    });
    set(r);
    go(p);
    choose(k);
    find(f);
    flag(u);
  }
  function reset() {
    edit("");
    write("");
    change(start);
  }
  async function batch(list: Source[], action: "import" | "sync") {
    if (!list.length) {
      say("No sources to synchronize.");
      return;
    }
    const errors: string[] = [];
    let done = 0;
    for (const item of list) {
      say("Processing " + (done + 1) + " of " + list.length);
      const timer = setInterval(() => void refresh().catch(() => {}), 2500);
      try {
        await call({
          action,
          ...item,
          ...(action === "import" ? { data } : {}),
        });
      } catch (e) {
        errors.push(item.id + " — " + (e as Error).message);
        if (/quota exhausted|YOUTUBE_API_KEY/.test(String(e))) break;
      } finally {
        clearInterval(timer);
      }
      done++;
    }
    say(
      errors.length
        ? errors.join("\n")
        : done +
            " of " +
            list.length +
            " completed. See the sync log for details.",
    );
    if (!errors.length) reset();
    await refresh(0);
  }
  if (!report)
    return (
      <form
        className="panel max-w-sm mx-auto mt-14 grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          pass.current = String(new FormData(e.currentTarget).get("password"));
          void run(() => refresh());
        }}
      >
        <LockKeyhole className="accent" />
        <h1>Catalogue admin</h1>
        <label>
          Administrator password
          <input
            name="password"
            autoComplete="current-password"
            type="password"
            className="field"
            required
          />
        </label>
        <button className="btn primary" disabled={busy}>
          Sign in
        </button>
        <p role="status">{message}</p>
      </form>
    );
  return (
    <div className="grid gap-6 max-w-6xl">
      <div className="line">
        <h1>Catalogue admin</h1>
        <button
          disabled={busy}
          className="btn"
          onClick={() => {
            pass.current = "";
            set(undefined);
            reset();
            say("");
          }}
        >
          <LogOut />
          Sign out
        </button>
      </div>
      {!report.configured && (
        <p>
          Set YOUTUBE_API_KEY in .env and restart to enable imports and
          synchronization.
        </p>
      )}
      <fieldset disabled={busy} className="grid gap-5 min-w-0">
        <div className="line">
          <div className="flex gap-2">
            {(["playlist", "video"] as const).map((k) => (
              <button
                key={k}
                onClick={() =>
                  run(async () => {
                    reset();
                    await refresh(0, k, "", false);
                  })
                }
                className={"btn capitalize " + (kind === k ? "active" : "")}
              >
                {k}s
              </button>
            ))}
          </div>
          <button
            className="btn"
            onClick={() =>
              run(async () =>
                batch(
                  (await call<{ sources: Source[] }>({ action: "sources" }))
                    .sources,
                  "sync",
                ),
              )
            }
          >
            <RefreshCw />
            Sync all sources
          </button>
        </div>
        <form
          className="panel grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              if (editing) {
                await call({ action: "edit", id: editing, kind, data });
                reset();
                await refresh();
                say("Changes saved.");
              } else
                await batch(
                  [
                    ...new Set(
                      urls
                        .split(/\r?\n/)
                        .map((s) => s.trim())
                        .filter(Boolean),
                    ),
                  ].map((id) => ({ kind, id })),
                  "import",
                );
            });
          }}
        >
          <h2>
            {editing
              ? "Edit " + editing
              : "Import YouTube " + kind + (kind === "playlist" ? "s" : "")}
          </h2>
          {!editing && (
            <label>
              {kind === "video"
                ? "Video URL or ID"
                : "Playlist URLs or IDs, one per line"}
              <textarea
                className="field"
                required
                rows={2}
                value={urls}
                onChange={(e) => write(e.target.value)}
                onInput={(e) =>
                  e.currentTarget.setCustomValidity(
                    kind === "video" &&
                      e.currentTarget.value.trim().includes("\n")
                      ? "Enter one video at a time."
                      : "",
                  )
                }
              />
            </label>
          )}
          <div className="grid md:grid-cols-3 gap-3">
            <label>
              Subject
              <select
                className="field"
                value={data.subject}
                onChange={(e) =>
                  change({ ...data, subject: e.target.value, topic: "" })
                }
              >
                {subjects.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Subcategory
              <select
                className="field"
                value={data.topic}
                onChange={(e) => change({ ...data, topic: e.target.value })}
              >
                <option value="">General</option>
                {subjectBySlug(data.subject)?.topics.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Spoken language
              <select
                className="field"
                value={data.language}
                onChange={(e) =>
                  change({
                    ...data,
                    language: e.target.value as Assignment["language"],
                  })
                }
              >
                {languages.map((lang) => (
                  <option key={lang}>{lang}</option>
                ))}
              </select>
            </label>
          </div>
          {kind === "playlist" && (
            <>
              <label>
                Course title override (optional)
                <input
                  className="field"
                  maxLength={200}
                  value={data.editorialTitle}
                  onChange={(e) =>
                    change({ ...data, editorialTitle: e.target.value })
                  }
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={data.enabled}
                  onChange={(e) =>
                    change({ ...data, enabled: e.target.checked })
                  }
                />{" "}
                Enabled
              </label>
            </>
          )}
          <div className="flex gap-2">
            <button className="btn primary">
              <Plus />
              {editing ? "Save changes" : "Import"}
            </button>
            {editing && (
              <button className="btn" type="button" onClick={reset}>
                Cancel
              </button>
            )}
          </div>
        </form>
        <p role="status" className="whitespace-pre-line accent">
          {message}
        </p>
        <div className="line">
          <h2>Sources</h2>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => refresh(0));
            }}
          >
            <input
              className="field !mt-0"
              placeholder="Title or ID"
              aria-label="Filter sources"
              value={filter}
              onChange={(e) => find(e.target.value)}
            />
            <button className="btn">Find</button>
          </form>
        </div>
        {kind === "video" && (
          <label>
            <input
              type="checkbox"
              checked={unavailable}
              onChange={() => run(() => refresh(0, kind, filter, !unavailable))}
            />{" "}
            Only unavailable or blocked
          </label>
        )}
        {!report.rows.length && <p>No matching {kind}s.</p>}
        {report.rows.map((r) => (
          <div className="line border-b border-[var(--line)] pb-3" key={r.id}>
            <div className="min-w-0 flex-1 basis-64">
              <h3>{r.editorialTitle || r.title}</h3>
              <p>
                {r.details} · {r.language} · {r.subject}{" "}
                {r.enabled === false ? " · Disabled" : ""}
              </p>
              <p className="text-xs">
                {r.id} · Synced {when(r.date)}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                className="btn"
                onClick={() => {
                  change({
                    ...r,
                    topic: r.topic || "",
                    enabled: r.enabled ?? true,
                    editorialTitle: r.editorialTitle || "",
                  });
                  edit(r.id);
                  window.scrollTo(0, 0);
                }}
              >
                Edit
              </button>
              {(kind === "playlist" ||
                r.details.includes("Individual import")) && (
                <button
                  className="btn"
                  onClick={() => run(() => batch([{ id: r.id, kind }], "sync"))}
                >
                  Sync
                </button>
              )}
              <button
                className="btn"
                onClick={() => {
                  if (
                    confirm(
                      kind === "video"
                        ? "Remove this video from all local courses? A later sync may restore it."
                        : "Remove this course and lectures unique to it?",
                    )
                  )
                    void run(async () => {
                      await call({ action: "remove", kind, id: r.id });
                      reset();
                      await refresh(0);
                    });
                }}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        <div className="flex gap-2">
          {page > 0 && (
            <button
              className="btn"
              onClick={() => run(() => refresh(page - 1))}
            >
              Previous
            </button>
          )}
          {report.more && (
            <button
              className="btn"
              onClick={() => run(() => refresh(page + 1))}
            >
              Next
            </button>
          )}
        </div>
      </fieldset>
      <h2>Sync log</h2>
      {!report.logs.length && <p>No imports yet.</p>}
      {report.logs.map((l) => (
        <div key={l.id}>
          <p>
            <b>{l.status}</b> · {l.source} · {when(l.startedAt)}
          </p>
          <p>
            {l.errorMessage ||
              [
                l.videosAdded + " added",
                l.videosUpdated + " updated",
                l.duplicates + " duplicates",
                l.unavailable + " unavailable",
              ].join(" · ")}
          </p>
        </div>
      ))}
    </div>
  );
}
