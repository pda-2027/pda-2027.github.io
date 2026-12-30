import { createSignal, onCleanup, onMount } from "solid-js";
import { createSaved } from "../storage.ts";
import { showToast } from "./toast.ts";

export const TABS = [
  { id: "party", name: "Festa" },
  { id: "teams", name: "Equipas" },
  { id: "games", name: "Jogos" },
  { id: "wall", name: "Mural" },
] as const;

export type Tab = (typeof TABS)[number]["id"];
export type GameId = "trivia" | "words" | "mafia" | "wavelength" | "missions";

const GAME_IDS: readonly GameId[] = ["trivia", "words", "mafia", "wavelength", "missions"];
const PREFIX = "#play-";
const [saved, setSaved] = createSaved("tab");
const [openGame, setOpenGame] = createSignal<GameId | undefined>(readGame());

export { openGame };

export function currentTab(): Tab {
  return TABS.find(({ id }) => id === saved())?.id ?? "party";
}

export function goToTab(tab: Tab): void {
  setSaved(tab);
}

export function addressOf(game: GameId): string {
  return PREFIX + game;
}

/** The open game lives in the address, so the phone's back button works. */
export function goToGame(game: GameId): void {
  location.replace(addressOf(game));
  setOpenGame(game);
}

/** Puts a game on everyone's stage, and tells those who are looking at something else. */
export function callToGame(game: GameId, news: string): void {
  goToGame(game);
  if (currentTab() !== "games") showToast(news);
}

export function followAddress(): void {
  const follow = (): void => {
    setOpenGame(readGame());
    if (currentTab() === "games") window.scrollTo(0, 0);
  };
  onMount(() => window.addEventListener("hashchange", follow));
  onCleanup(() => window.removeEventListener("hashchange", follow));
}

function readGame(): GameId | undefined {
  return GAME_IDS.find((game) => location.hash === addressOf(game));
}
