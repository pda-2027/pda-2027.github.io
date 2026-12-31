import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { StageGame } from "../src/live/protocol.ts";
import { FakeSocket } from "./world/fake-socket.ts";
import { click, closeApp, connect, createWorld, find, get, liveState, openApp, settle } from "./world/party-world.tsx";

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-31T21:00:00Z") }));
afterEach(() => { closeApp(); vi.useRealTimers(); });

const GAMES: readonly StageGame[] = ["trivia", "words", "sides", "mafia"];
const isHeld = (): boolean => document.body.classList.contains("is-held");
const openGames = (): string[] => [...document.querySelectorAll(".game:not([hidden])")].map(({ id }) => id);

describe("the game the host puts on every phone", () => {
  test("takes a guest there from anywhere, and leaves no way out until it ends", async () => {
    await openApp(createWorld(), { tab: "wall" });
    const socket = connect(liveState());
    for (const stage of GAMES) {
      socket.say(liveState({ stage }));
      expect(document.body.dataset).toMatchObject({ tab: "games", stage });
      expect(openGames()).toEqual([`game-${stage}`]);
      expect(find(".tabs"), stage).toBeNull();
      expect(isHeld()).toBe(true);
    }
    socket.say(liveState());
    expect(isHeld()).toBe(false);
    expect(find(".tabs")).not.toBeNull();
  });

  test("stays on screen when the guest goes back in the browser", async () => {
    await openApp(createWorld());
    connect(liveState({ stage: "sides" }));
    location.hash = "#play-mafia";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(openGames()).toEqual(["game-sides"]);
  });

  test("takes the host too, who leaves through the list of games", async () => {
    await openApp(createWorld(), { host: true, tab: "wall" });
    const socket = connect(liveState({ host: true }));
    socket.say(liveState({ host: true, stage: "sides" }));
    expect(document.body.dataset).toMatchObject({ tab: "games", stage: "sides" });
    expect(find(".tabs")).toBeNull();
    location.hash = "#board";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    click("#t-teams");
    socket.say(liveState({ host: true, stage: "sides", scores: [1, 0, 0] }));
    expect(document.body.dataset.tab).toBe("teams");
  });

  test("survives a short network failure, but not a long one", async () => {
    await openApp(createWorld());
    connect(liveState({ stage: "trivia" })).close();
    await settle(5000);
    expect(isHeld()).toBe(true);
    await settle(11_000);
    expect(isHeld()).toBe(false);
  });

  test("makes way for the countdown at midnight", async () => {
    vi.setSystemTime(new Date("2026-12-31T23:59:40Z"));
    await openApp(createWorld());
    connect(liveState({ stage: "sides" }));
    expect(isHeld()).toBe(true);
    await settle(12_000);
    expect(isHeld()).toBe(false);
    expect(document.body.dataset.tab).toBe("party");
  });

  test("is closed by the host when the game has no end button", async () => {
    await openApp(createWorld(), { host: true });
    const socket = connect(liveState({ host: true, stage: "words" }));
    click("#end-words");
    expect(socket.sentOf("stage")).toEqual([{ type: "stage", game: null }]);
  });
});

describe("the points", () => {
  const points = (): string[] => [...document.querySelectorAll("#strip b")].map(({ textContent }) => textContent ?? "");

  test("are on screen during a game, and change by themselves", async () => {
    await openApp(createWorld());
    const socket = connect(liveState({ stage: "sides", scores: [0, 2, 0] }));
    expect(points()).toEqual(["0", "2", "0"]);
    socket.say(liveState({ stage: "sides", scores: [3, 2, 0] }));
    expect(points()).toEqual(["3", "2", "0"]);
    expect(get("#strip .is-leading").textContent).toContain("Doze Passas");
  });

  test("are on the board too, once, and four teams go two by two", async () => {
    await openApp(createWorld());
    for (const [teams, columns] of [[2, "2"], [3, "3"], [4, "2"], [5, "3"], [6, "3"]] as const) {
      connect(liveState({ scores: Array.from({ length: teams }, () => 0) }));
      expect(document.querySelectorAll("#strip")).toHaveLength(1);
      expect(get("#lobbyPage #strip").style.getPropertyValue("--columns")).toBe(columns);
    }
  });

  test("say who won at the end of trivia", async () => {
    await openApp(createWorld());
    connect(liveState({ stage: "trivia", scores: [1, 4, 4], trivia: { phase: "finished" } }));
    expect(get("#winners").textContent).toBe("Empate em primeiro, com 4 pontos: Cuecas\u00a0Azuis e Pé\u00a0Direito!");
  });
});

describe("starting a game", () => {
  test("needs nobody else connected", async () => {
    await openApp(createWorld(), { host: true });
    const socket = connect(liveState({ host: true, online: ["Ana"] }));
    click("#sidesStart");
    expect(socket.sentOf("sides")).toEqual([{ type: "sides", step: "start", round: 0 }]);
    await settle(600);
    click("#triviaStart");
    expect(socket.sentOf("trivia")).toHaveLength(1);
  });

  test("of trivia sends the host to the draw while there are no teams", async () => {
    await openApp(createWorld({ teams: 0 }), { host: true });
    connect(liveState({ host: true, scores: [] }));
    expect(find("#triviaStart")).toBeNull();
    click("#goToDraw");
    expect(document.body.dataset.tab).toBe("teams");
  });
});

describe("the shared clock", () => {
  test("runs on a guest's phone when the host says so, again and again", async () => {
    await openApp(createWorld());
    const start = (endsAt: number): void => FakeSocket.last.say(liveState({ stage: "words", clock: { endsAt, remainingMs: 30_000 } }));
    connect(liveState({ stage: "words" }));
    expect((get(".timer") as HTMLButtonElement).disabled).toBe(true);
    start(1);
    await settle(10_000);
    expect(get(".timer-number").textContent).toBe("20");
    FakeSocket.last.say({ type: "pong" });
    await settle(10_000);
    FakeSocket.last.say({ type: "pong" });
    await settle(10_100);
    expect(get(".timer-number").textContent).toBe("Tempo!");
    start(2);
    await settle(1000);
    expect(get(".timer-number").textContent).toBe("29");
    FakeSocket.last.close();
    expect(find(".timer")).toBeNull();
  });
});
