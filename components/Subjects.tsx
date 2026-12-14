import { SubjectArt } from "./SubjectArt";
import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  Landmark,
  Pyramid,
  Castle,
  ScrollText,
  Globe,
  Palette,
  MapPinned,
  Mountain,
  Earth,
  ChartNoAxesCombined,
  Leaf,
  Atom,
  Handshake,
  Shield,
  Users,
  Scale,
  BookHeart,
  Waves,
  Wheat,
  Newspaper,
  Calculator,
  LibraryBig,
  NotebookPen,
  PenLine,
  Files,
  GraduationCap,
} from "lucide-react";
import { subjects } from "@/lib/subjects";
const icons = [
  Landmark,
  Pyramid,
  Castle,
  ScrollText,
  Globe,
  Palette,
  MapPinned,
  Mountain,
  Earth,
  ChartNoAxesCombined,
  Leaf,
  Atom,
  Handshake,
  Shield,
  Users,
  Scale,
  BookHeart,
  Waves,
  Wheat,
  Newspaper,
  Calculator,
  LibraryBig,
  NotebookPen,
  PenLine,
  Files,
  GraduationCap,
];
const popular = [
  [0, "Indian Polity", "#7054d6"],
  [3, "Modern History", "#c67925"],
  [6, "Indian Geography", "#198e7a"],
  [9, "Indian Economy", "#4078d7"],
  [10, "Environment & Ecology", "#55953a"],
  [11, "Science & Technology", "#9952ce"],
  [19, "Current Affairs", "#d75e66"],
  [20, "CSAT", "#37899f"],
] as const;
export function Explore() {
  return (
    <section className="max-w-7xl mx-auto">
      <div className="line mb-4">
        <h2>Explore subjects</h2>
        <Link className="inline accent" href="/categories">
          View all subjects <ArrowRight />
        </Link>
      </div>
      <div className="tiles">
        {popular.map(([i, name, tone], index) => {
          return (
            <Link
              className="tile"
              key={i}
              style={{ "--tone": tone } as React.CSSProperties}
              href={"/categories/" + subjects[i].slug}
            >
              <span>{name}</span>
              <SubjectArt index={index} />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
export function Categories() {
  return (
    <>
      <h1>Categories</h1>
      <div className="cards">
        {subjects.map(({ name, slug, topics }, i) => {
          const Icon = icons[i];
          return (
            <section key={slug} className="panel">
              <Link
                className="flex gap-3 items-center hover:underline mb-4"
                href={"/categories/" + slug}
              >
                <Icon className="accent" size={21} />
                <h3>{name}</h3>
                <ChevronRight size={16} className="ml-auto muted" />
              </Link>
              <div className="grid gap-2">
                {topics.map((t) => (
                  <Link
                    key={t.slug}
                    href={"/categories/" + slug + "/" + t.slug}
                    className="muted hover:underline"
                  >
                    {t.name}
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
