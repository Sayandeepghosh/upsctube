import { renderCatalogue } from "@/components/Catalogue";
import { lectures, courses, counts } from "@/lib/catalogue";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

async function description(id: string) {
  return (
    await db.video.findUnique({
      where: { youtubeVideoId: id },
      select: { description: true },
    })
  )?.description;
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ route?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return renderCatalogue(
    { lectures, courses, counts, description },
    await params,
    await searchParams,
  );
}
