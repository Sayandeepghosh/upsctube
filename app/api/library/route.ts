import { z } from "zod";
import { lectures } from "@/lib/catalogue";
export async function POST(request: Request) {
  const ids = z
    .array(z.string().regex(/^[\w-]{11}$/))
    .max(24)
    .safeParse(await request.json().catch(() => null));
  if (!ids.success) return Response.json([], { status: 400 });
  return Response.json((await lectures({ ids: ids.data })).items);
}
