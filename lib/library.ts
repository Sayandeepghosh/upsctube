export type Progress = { at: number; seconds: number; done: boolean };
export type Library = {
  liked: string[];
  later: string[];
  history: Record<string, Progress>;
  languages: Record<string, string>;
  minimum: number;
};
export const initial: Library = {
  liked: [],
  later: [],
  history: {},
  languages: {},
  minimum: 30,
};
const key = "up:library";
export function read(storage: Pick<Storage, "getItem">): Library {
  try {
    return { ...initial, ...JSON.parse(storage.getItem(key) || "{}") };
  } catch {
    return initial;
  }
}
export function save(
  storage: Pick<Storage, "getItem" | "setItem">,
  fn: (current: Library) => Library,
) {
  const state = fn(read(storage));
  storage.setItem(key, JSON.stringify(state));
  return state;
}
export function toggle(state: Library, list: "liked" | "later", id: string) {
  const items = state[list];
  return {
    ...state,
    [list]: items.includes(id) ? items.filter((v) => v !== id) : [id, ...items],
  };
}
export function progress(
  state: Library,
  id: string,
  seconds: number,
  done?: boolean,
) {
  const next = {
    at: Date.now(),
    seconds,
    done: done ?? state.history[id]?.done ?? false,
  };
  return { ...state, history: { ...state.history, [id]: next } };
}
export function selectLanguage(state: Library, slug: string, language: string) {
  return { ...state, languages: { ...state.languages, [slug]: language } };
}
export function historyIds(state: Library) {
  return Object.keys(state.history).sort(
    (a, b) => state.history[b].at - state.history[a].at,
  );
}
export function inProgressIds(state: Library) {
  return historyIds(state).filter((id) => {
    const entry = state.history[id];
    return !entry.done && entry.seconds > 0;
  });
}
