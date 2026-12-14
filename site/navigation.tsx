import type { AnchorHTMLAttributes } from "react";

// Hash links keep deep links reloadable on any GitHub Pages project path.
export default function Link({
  href,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...props} href={"#" + href} />;
}
export function locationParts() {
  const value = location.hash.slice(1) || "/";
  const [path, ...query] = value.split("?");
  return { path, params: new URLSearchParams(query.join("?")) };
}
export function usePathname() {
  return locationParts().path;
}
export function useSearchParams() {
  return locationParts().params;
}
const router = {
  push(path: string) {
    location.hash = path;
  },
  replace(path: string) {
    location.replace("#" + path);
  },
};
export function useRouter() {
  return router;
}
export class MissingRoute extends Error {}
export function notFound(): never {
  throw new MissingRoute();
}
