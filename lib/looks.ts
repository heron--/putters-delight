import { ANIMAL_IDS } from "./animals";
import type { League, Player } from "./league";

/** Disc plastics. The order is checked for colour-blind separation between neighbours. */
export const COLORS: Record<string, { label: string; hex: string }> = {
  pink: { label: "Pink", hex: "#d6336c" },
  orange: { label: "Orange", hex: "#e8820c" },
  blue: { label: "Blue", hex: "#1f7ae0" },
  green: { label: "Green", hex: "#0f9d58" },
  violet: { label: "Violet", hex: "#7a4ce0" },
  teal: { label: "Teal", hex: "#00a3b4" },
  gold: { label: "Gold", hex: "#c98a00" },
  red: { label: "Red", hex: "#d63a2f" },
};
export const COLOR_IDS = Object.keys(COLORS);

export const hex = (p: Pick<Player, "color">) => (COLORS[p.color] ?? COLORS.blue).hex;

export function freshLook(l: League) {
  const taken = l.players.filter((p) => !p.archived);
  const least = (ids: string[], key: "animal" | "color") => {
    const count = (id: string) => taken.filter((p) => p[key] === id).length;
    return ids.reduce((best, id) => (count(id) < count(best) ? id : best));
  };
  return { animal: least(ANIMAL_IDS, "animal"), color: least(COLOR_IDS, "color") };
}

export const percent = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const shortDate = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export const listNames = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
