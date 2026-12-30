import { type CSSProperties, memo, type ReactNode } from "react";
import aviator from "./art/aviator.webp";
import boss from "./art/boss.webp";
import bot from "./art/bot.webp";
import chief from "./art/chief.webp";
import couple from "./art/couple.webp";
import fighter from "./art/fighter.webp";
import marksman from "./art/marksman.webp";
import strategist from "./art/strategist.webp";
import sweethearts from "./art/sweethearts.webp";
import villager from "./art/villager.webp";
import { Floodlights, Seam, Wicket } from "./cricket";
import { CREAM, INK } from "./kit";
import { Cards, Dice } from "./random";

interface Poster {
  /** Colours behind the picture, from its top edge down. */
  sky: [string, string];
  /** Colour for highlights. */
  accent: string;
  /** Text colour that reads on the sky. */
  on?: string;
  /** Where the eye should land, as fractions across and down, when only part of the picture fits. */
  focus: [number, number];
  image?: string;
  draw?: () => ReactNode;
}

const PICTURES = {
  chief: { image: chief, sky: ["#fbd7a3", "#c07c46"], accent: "#8a4a25", focus: [0.55, 0.22] },
  marksman: { image: marksman, sky: ["#faa94c", "#c0621f"], accent: "#a84d18", focus: [0.52, 0.28] },
  aviator: { image: aviator, sky: ["#f7b567", "#b9692f"], accent: "#99501f", focus: [0.4, 0.24] },
  fighter: { image: fighter, sky: ["#d65d3d", "#7c1f1b"], accent: "#9c2a20", on: CREAM, focus: [0.46, 0.26] },
  boss: { image: boss, sky: ["#fccc8e", "#b87443"], accent: "#8a4a25", focus: [0.47, 0.27] },
  villager: { image: villager, sky: ["#fcca8b", "#c0733f"], accent: "#a03428", focus: [0.58, 0.28] },
  sweethearts: { image: sweethearts, sky: ["#f0b271", "#a9603a"], accent: "#6f3224", focus: [0.56, 0.3] },
  couple: { image: couple, sky: ["#f4b871", "#b56a3c"], accent: "#a03428", focus: [0.55, 0.3] },
  strategist: { image: strategist, sky: ["#f6aa5b", "#b3632c"], accent: "#8c4519", focus: [0.48, 0.27] },
} satisfies Record<string, Poster>;

const SCENES = {
  wicket: { draw: Wicket, sky: ["#f3b55c", "#dd8a3e"], accent: "#2f6a42", focus: [0.5, 0.5] },
  floodlights: { draw: Floodlights, sky: ["#123c3a", "#2b7560"], accent: "#2f7d55", on: CREAM, focus: [0.5, 0.55] },
  seam: { draw: Seam, sky: ["#6fae78", "#2f6a42"], accent: "#b3302a", focus: [0.5, 0.52] },
  cards: { draw: Cards, sky: ["#7c2a4a", "#2e1736"], accent: "#7c2a4a", on: CREAM, focus: [0.5, 0.46] },
  dice: { draw: Dice, sky: ["#32386b", "#7c2a4a"], accent: "#4a3a7c", on: CREAM, focus: [0.5, 0.52] },
  bot: { image: bot, sky: ["#bfe0dc", "#3f7f80"], accent: "#2f6f70", focus: [0.55, 0.22] },
} satisfies Record<string, Poster>;

const POSTERS = { ...PICTURES, ...SCENES } as Record<PosterName, Poster>;
export type PictureName = keyof typeof PICTURES;
export type PosterName = PictureName | keyof typeof SCENES;
export const CAST = Object.keys(PICTURES) as PictureName[];

/** The collection: posters open up as a player's XP across all topics grows. */
export const COLLECTION: { name: PictureName; title: string; xp: number }[] = [
  { name: "villager", title: "The Village Hero", xp: 0 }, { name: "aviator", title: "The Aviator", xp: 150 }, { name: "sweethearts", title: "First Love", xp: 400 },
  { name: "marksman", title: "The Marksman", xp: 800 }, { name: "fighter", title: "The Fighter", xp: 1_400 }, { name: "strategist", title: "The Strategist", xp: 2_200 },
  { name: "couple", title: "The Reunion", xp: 3_200 }, { name: "chief", title: "The Chief", xp: 4_500 }, { name: "boss", title: "The Boss", xp: 6_000 },
];
export const nextPoster = (xp: number) => COLLECTION.find((p) => p.xp > xp);

/** Film pictures belong to Movies and Music packs. Cricket keeps scenes of its own. */
const OWN: Record<string, PosterName[]> = { cricket: ["wicket", "floodlights", "seam"] };
const COVERS: Record<string, PosterName> = {
  movies: "boss", "movies-mix": "boss", "vada-chennai": "chief", vikram: "fighter", "96": "sweethearts",
  music: "sweethearts", "music-mix": "sweethearts", roja: "couple",
};
const scenesFor = (id: string) => OWN[id] ?? (id === "cricket" ? OWN.cricket : undefined);
export const topicPoster = (id: string): PosterName => scenesFor(id)?.[0] ?? COVERS[id] ?? "villager";

/** The scenes of a topic that has its own, such as Cricket. */
export const ownScenes = (topicId: string): PosterName[] | undefined => scenesFor(topicId);

/** A poster for each question, in an order both players share. */
export function matchPosters(matchId: string, topicId: string, rounds: number): PosterName[] {
  let seed = 7;
  for (const c of matchId) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const names = [...(scenesFor(topicId) ?? CAST)];
  for (let i = names.length - 1; i > 0; i--) {
    seed = (seed * 1_103_515_245 + 12_345) >>> 0;
    const j = (seed >>> 8) % (i + 1);
    [names[i], names[j]] = [names[j], names[i]];
  }
  return Array.from({ length: rounds }, (_, i) => names[i % names.length]);
}

/** Fetches a topic's pictures early, so no round opens on a blank sheet. */
export function preload(topicId: string) {
  for (const name of [...(scenesFor(topicId) ?? CAST), "bot" as const]) { const { image } = POSTERS[name]; if (image) new Image().src = image; }
}

export function theme(name: PosterName): CSSProperties {
  const { sky, on = INK, accent, focus } = POSTERS[name];
  return { "--sky": sky[0], "--horizon": sky[1], "--on": on, "--accent": accent, "--fx": focus[0], "--fy": focus[1] } as CSSProperties;
}

/** The artwork alone, filling whatever box it is given. `live` sets it moving, `at` moves the focus sideways. */
export const Scene = memo(function Scene({ name, live, at, className = "" }: { name: PosterName; live?: boolean; at?: number; className?: string }) {
  const { image, draw } = POSTERS[name];
  return (
    <div className={`scene ${live ? "live" : ""} ${className}`} style={{ ...theme(name), ...(at !== undefined && { "--fx": at }) } as CSSProperties} aria-hidden>
      {image ? <img src={image} alt="" draggable={false} /> : <svg viewBox="0 0 300 400">{draw!()}</svg>}
    </div>
  );
});
