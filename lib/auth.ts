import { timingSafeEqual, createHash } from "node:crypto";
const digest = (value: string) => createHash("sha256").update(value).digest();
let failures = 0,
  until = 0;
export function authorize(request: Request) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return 503;
  if (
    request.headers.get("content-type") !== "application/json" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return 403;
  const now = Date.now();
  if (now > until) {
    until = now + 60000;
    failures = 0;
  }
  if (failures >= 15) return 429;
  const token = request.headers.get("authorization");
  if (
    !token ||
    !timingSafeEqual(
      digest(token),
      digest("Bearer " + encodeURIComponent(expected)),
    )
  ) {
    failures++;
    return 401;
  }
  return 200;
}
