import { searchRows } from "@/lib/catalogue";

export async function GET() {
  return Response.json(await searchRows(), {
    headers: { "Cache-Control": "private, max-age=300" },
  });
}
