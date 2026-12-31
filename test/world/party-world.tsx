import { cleanup, render } from "@solidjs/testing-library";
import { vi } from "vitest";
import { App } from "../../src/App.tsx";
import type { LiveState, SidesState, TriviaState } from "../../src/live/protocol.ts";
import type { PartyApi } from "../../src/party/api.ts";
import type { Mission, PartyData, Player, Role } from "../../src/party/types.ts";
import { FakeSocket } from "./fake-socket.ts";

export const GUESTS: readonly Player[] = [
  { id: "p1", name: "Ana", team: 1 },
  { id: "p2", name: "Bruno", team: 2 },
  { id: "p3", name: "Carla", team: 3 },
  { id: "p4", name: "Duarte", team: 1 },
  { id: "p5", name: "Eva", team: 2 },
];

export interface World {
  party: PartyData;
  /** What the database answers instead, while it is set. */
  failure: string;
  role: Role;
  mission: Mission;
  readonly calls: string[];
  readonly api: PartyApi;
}

export function createWorld(changes: Partial<PartyData> = {}): World {
  const calls: string[] = [];
  const answer = <T,>(name: string, value: () => T): Promise<T> => {
    calls.push(name);
    return world.failure ? Promise.reject(new Error(world.failure)) : Promise.resolve(structuredClone(value()));
  };
  const world: World = {
    party: { info: null, teams: 3, players: GUESTS, entries: [], host: false, mafia: { round: 0, narrator: null, players: [] }, ...changes },
    failure: "",
    role: "mafia",
    mission: { text: "Diz abacaxi", swapped: false, approved: false },
    calls,
    api: {
      read: (_code, hostCode) => answer("read", () => ({ ...world.party, host: hostCode === "host" })),
      join: (_code, name) => answer("join", () => join(world, name)),
      add: () => answer("add", () => null),
      remove: () => answer("remove", () => null),
      draw: () => answer("draw", () => null),
      saveInfo: () => answer("saveInfo", () => null),
      dealRoles: () => answer("dealRoles", () => null),
      endRound: () => answer("endRound", () => null),
      readRole: () => answer("readRole", () => world.role),
      readCast: () => answer("readCast", () => []),
      readMission: () => answer("readMission", () => world.mission),
      swapMission: () => answer("swapMission", () => (world.mission = { text: "Diz bacalhau", swapped: true, approved: false })),
      listMissions: () => answer("listMissions", () => [{ player: "p2", ...world.mission }]),
      approveMission: () => answer("approveMission", () => (world.mission = { ...world.mission, approved: true })),
      releaseMission: () => answer("releaseMission", () => null),
    },
  };
  return world;
}

function join(world: World, name: string): Player {
  const player: Player = { id: "new", name, team: 1 };
  world.party = { ...world.party, players: [...world.party.players, player] };
  return player;
}

interface Phone {
  readonly me?: string;
  readonly host?: boolean;
  readonly tab?: string;
}

/** Opens the app on a phone that has been here before. */
export async function openApp(world: World, { me = "p1", host = false, tab = "games" }: Phone = {}): Promise<void> {
  localStorage.setItem("pda-code", "demo");
  if (me) localStorage.setItem("pda-me", me);
  if (host) localStorage.setItem("pda-host", "host");
  render(() => <App api={world.api} />);
  await settle();
  if (tab && find("#app")) click(`#t-${tab}`);
}

export function closeApp(): void {
  cleanup();
  document.body.replaceChildren();
}

/** Lets every answer that is already on its way arrive. */
export async function settle(ms = 0): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  await vi.advanceTimersByTimeAsync(0);
}

export function find(selector: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(selector);
}

export function get(selector: string): HTMLElement {
  const element = find(selector);
  if (!element) throw new Error(`${selector} is not on the page`);
  return element;
}

export function click(selector: string): void {
  get(selector).click();
}

export function type(selector: string, text: string): void {
  const field = get(selector) as HTMLInputElement;
  field.value = text;
  field.dispatchEvent(new InputEvent("input", { bubbles: true }));
}

export function submit(selector: string): void {
  get(selector).dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
}

const IDLE: TriviaState = { phase: "idle", position: 0, total: 15, question: null, answer: null, buzz: null, lockedTeams: [] };

const NO_SIDES: SidesState = {
  phase: "idle", round: 0, total: 0, question: "", left: "", right: "", remainingMs: 0, lengthMs: 15_000, votes: 0, mine: null, isIn: false, result: null, past: [],
};

type LiveChanges = Partial<Omit<LiveState, "trivia" | "sides">> & { readonly trivia?: Partial<TriviaState>; readonly sides?: Partial<SidesState> };

export function liveState(changes: LiveChanges = {}): LiveState {
  const { trivia, sides, ...rest } = changes;
  return { type: "state", host: false, stage: null, clock: { endsAt: null, remainingMs: 30_000 }, scores: [0, 0, 0], missionsOn: true, online: [], ...rest, trivia: { ...IDLE, ...trivia }, sides: { ...NO_SIDES, ...sides } };
}

export function connect(state: LiveState): FakeSocket {
  const socket = FakeSocket.last;
  if (socket.readyState !== FakeSocket.OPEN) socket.open();
  socket.say(state);
  return socket;
}
