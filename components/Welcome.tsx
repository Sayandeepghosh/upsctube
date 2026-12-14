import { BookOpen, ChevronDown } from "lucide-react";
import { Explore } from "./Subjects";
export function Welcome() {
  return (
    <>
      <h1>Home</h1>
      <div className="empty !pt-[clamp(10px,4vh,48px)] !pb-[clamp(46px,8vh,94px)]">
        <img alt="" width={232} height={148} src="/shelf.svg" />
        <h2 className="!text-[23px] mt-1">No lectures yet</h2>
        <p>
          Once a YouTube playlist is imported, your home feed will fill up with
          curated UPSC lectures.
        </p>
        <details className="mt-2 group">
          <summary className="btn active w-fit mx-auto">
            <BookOpen />
            How to add lectures
            <ChevronDown className="group-open:rotate-180" />
          </summary>
          <p className="mt-4 text-sm">
            The catalogue owner can set the YouTube API key and administrator
            password, then open <code>/admin</code>, paste a public playlist
            URL, choose the subject and spoken language, and select Import.
          </p>
        </details>
      </div>
      <Explore />
    </>
  );
}
