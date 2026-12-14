import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ListVideo,
  Film,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { z } from "zod";
import type { lectures, courses, counts, Lecture } from "@/lib/catalogue";
import { subjectBySlug, href } from "@/lib/subjects";

import { Categories } from "@/components/Subjects";
import { Welcome } from "@/components/Welcome";
import { Minimum, Languages, Pages, Refresh } from "@/components/Browse";
import { Videos, Courses, Queue, Actions } from "@/components/Cards";
import { LibraryPage, Settings } from "@/components/Library";
import { Player } from "@/components/Player";

export interface Catalogue {
  lectures: typeof lectures;
  courses: typeof courses;
  counts: typeof counts;
  description: (id: string) => Promise<string | undefined>;
  localLookup?: (ids: string[]) => Lecture[];
}
const number = z.coerce.number().int().min(1).max(100000).catch(1);
const query = z.object({
  lang: z.string().optional().catch(undefined),
  page: number,
  cp: number,
  seed: z.coerce
    .number()
    .int()
    .min(0)
    .max(10000000)
    .optional()
    .catch(undefined),
  min: z.coerce.number().int().min(1).max(600).catch(30),
  q: z.string().trim().max(160).catch(""),
  course: z.string().max(80).optional().catch(undefined),
});
type Query = z.infer<typeof query>;
function Empty({
  title,
  text,
  icon = "film",
}: {
  title: string;
  text: string;
  icon?: string;
}) {
  const Icon = icon === "film" ? Film : icon === "search" ? Search : ListVideo;
  return (
    <div className="empty">
      <Icon />
      <h2>{title}</h2>
      <p>{text}</p>
      <Link className="btn active" href="/categories">
        Browse categories
      </Link>
    </div>
  );
}
async function subjectPage(
  { counts, courses, lectures }: Catalogue,
  {
    slug,
    topic,
    q,
  }: {
    slug: string;
    topic?: string;
    q: Query;
  },
) {
  const s = subjectBySlug(slug),
    sub = s?.topics.find((t) => t.slug === topic);
  if (!s || (topic && !sub)) notFound();
  const choices = await counts({ slug, topic });
  const language = choices.find((c) => c.language === q.lang)?.language;
  const filter = { slug, topic, language };
  const [list, feed] = choices.length
    ? await Promise.all([
        courses({ ...filter, page: q.cp }),
        lectures({ ...filter, page: q.page }),
      ])
    : [];
  return (
    <>
      <Link
        className="inline !justify-start muted mb-4"
        href={topic ? "/categories/" + slug : "/categories"}
      >
        <ChevronLeft />
        {topic ? s.name : "Categories"}
      </Link>
      <h1>
        {sub?.name || s.name}
        {language && " — " + language}
      </h1>
      {choices.length > 0 && (
        <>
          {!language && <p className="mt-4">Filter by lecture language</p>}
          <Languages choices={choices} selected={language} slug={slug} />
        </>
      )}
      {!topic && (
        <details className="mt-5 max-w-3xl" open={!language}>
          <summary>Subcategories</summary>
          <div className="grid sm:grid-cols-2 mt-2">
            {s.topics.map((t) => (
              <Link
                className="topic muted"
                href={"/categories/" + slug + "/" + t.slug}
                key={t.slug}
              >
                {t.name}
                <ChevronRight className="ml-auto" size={15} />
              </Link>
            ))}
          </div>
        </details>
      )}
      {!choices.length && (
        <Empty
          title="No lectures in this category yet"
          text="Lectures and language options will appear here once courses are added."
        />
      )}
      {list && feed && (
        <>
          {(list.items.length > 0 || q.cp > 1) && (
            <>
              <h2 className="mt-8">Complete courses</h2>
              <Courses items={list.items} />
              <Pages more={list.more} param="cp" />
            </>
          )}
          <h2 className="mt-8">Individual lectures</h2>
          <Videos items={feed.items} />
          <Pages more={feed.more} />
        </>
      )}
    </>
  );
}
async function watchPage(
  { courses, lectures, description }: Catalogue,
  v: Lecture,
) {
  const [course, info, related] = await Promise.all([
    v.course
      ? courses({ course: v.course }).then((r) => r.items[0])
      : undefined,
    description(v.id),
    lectures({ prefer: v, exclude: v.id }),
  ]);
  const entries = course ? (await lectures({ course: course.id })).items : [];
  const i = entries.findIndex((r) => r.id === v.id);
  return (
    <>
      <div className="watch">
        <div className="min-w-0">
          <Player key={v.id} id={v.id} />
          <h1 className="mt-4 !text-[21px]">{v.title}</h1>
          <p className="mt-2">
            {v.channel} ·{" "}
            <Link className="accent" href={"/categories/" + v.slug}>
              {v.subject}
            </Link>{" "}
            · {v.language}
          </p>
          <div className="flex flex-wrap gap-2 my-5">
            <Actions v={v} />
          </div>
          {course && (
            <div className="line mb-5">
              {i > 0 && (
                <Link className="btn" href={href(entries[i - 1], course.id)}>
                  <ChevronLeft />
                  Previous lecture
                </Link>
              )}
              {entries[i + 1] && (
                <Link
                  className="btn ml-auto"
                  href={href(entries[i + 1], course.id)}
                >
                  Next lecture
                  <ChevronRight />
                </Link>
              )}
            </div>
          )}
          {info && (
            <details className="bg-[var(--soft)] rounded-xl p-4">
              <summary>Description</summary>
              <p className="whitespace-pre-wrap mt-3">{info}</p>
            </details>
          )}
        </div>
        {course && <Queue items={entries} course={course} current={v.id} />}
      </div>
      {!!related.items.length && (
        <>
          <h2 className="mt-9">Related lectures</h2>
          <Videos items={related.items.slice(0, 8)} />
        </>
      )}
    </>
  );
}
export async function renderCatalogue(
  source: Catalogue,
  params: { route?: string[] },
  searchParams: Record<string, string | string[] | undefined>,
) {
  const { lectures, courses } = source;
  const [section = "", id, topic, extra] = params.route || [];
  const q = query.parse(searchParams);
  if (
    extra ||
    (topic && section !== "categories") ||
    (id && !["categories", "watch", "playlists"].includes(section))
  )
    notFound();
  switch (section) {
    case "settings":
      return <Settings />;
    case "continue":
    case "history":
    case "liked":
    case "later":
      return (
        <LibraryPage
          key={section}
          list={section}
          localLookup={source.localLookup}
        />
      );
    case "categories":
      return id ? subjectPage(source, { slug: id, topic, q }) : <Categories />;
    case "playlists": {
      const list = await courses({ course: id, page: id ? 1 : q.page });
      if (id) {
        if (!list.items.length) notFound();
        return (
          <Queue
            course={list.items[0]}
            items={(await lectures({ course: id })).items}
          />
        );
      }
      return (
        <>
          <h1>Playlists</h1>
          {list.items.length ? (
            <Courses items={list.items} />
          ) : (
            <Empty
              icon="list"
              title="No playlists yet"
              text="Complete courses will appear here after import."
            />
          )}
          <Pages more={list.more} />
        </>
      );
    }
    case "watch": {
      if (!id) notFound();
      const v = (await lectures({ ids: [id], course: q.course })).items[0];
      if (!v)
        return (
          <Empty
            title="Lecture unavailable"
            text="This lecture may have been removed or disabled."
          />
        );
      return watchPage(source, v);
    }
    case "":
    case "longs":
    case "search": {
      const search = section === "search",
        long = section === "longs";
      const feed = await lectures({
        page: q.page,
        seed: q.seed,
        min: long ? q.min : undefined,
        q: search ? q.q : undefined,
      });
      if (!section && !feed.items.length && q.page === 1) return <Welcome />;
      return (
        <>
          <div className="line">
            <h1>
              {search ? "Results for “" + q.q + "”" : long ? "Longs" : "Home"}
            </h1>
            {!section && <Refresh />}
          </div>
          {long && <Minimum minutes={q.min} />}
          {feed.items.length ? (
            <Videos items={feed.items} />
          ) : (
            <Empty
              title={search ? "No matches found" : "No lectures here yet"}
              icon={search ? "search" : "film"}
              text={
                search
                  ? "Try a different topic, subject or channel."
                  : "Try another category or change the duration in Settings."
              }
            />
          )}
          <Pages more={feed.more} seed={search ? undefined : feed.seed} />
        </>
      );
    }
    default:
      notFound();
  }
}
