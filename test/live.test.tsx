import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { TriviaPhase } from "../src/live/protocol.ts";
import { FakeSocket } from "./world/fake-socket.ts";
import { click, closeApp, connect, createWorld, find, get, liveState, openApp, settle } from "./world/party-world.tsx";

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-31T21:00:00Z") }));
afterEach(() => { closeApp(); vi.useRealTimers(); });

const PHASES: readonly TriviaPhase[] = ["idle", "open", "buzzed", "revealed", "finished"];
const LOCKED: readonly (readonly number[])[] = [[], [1], [2], [1, 2]];
const HOST_BUTTONS: Readonly<Record<TriviaPhase, readonly string[]>> = {
  idle: ["triviaStart"],
  open: ["triviaReveal", "triviaStop"],
  buzzed: ["triviaRight", "triviaWrong", "triviaStop"],
  revealed: ["triviaNext", "triviaStop"],
  finished: ["triviaStart"],
};

function triviaIn(phase: TriviaPhase, isHost: boolean, lockedTeams: readonly number[] = []): ReturnType<typeof liveState> {
  const isAsking = phase !== "idle" && phase !== "finished";
  const isAnswerSent = isAsking && (isHost || phase === "revealed");
  const buzz = phase === "buzzed" ? { player: "p2", name: "Bruno", team: 2 } : null;
  return liveState({ host: isHost, trivia: { phase, question: isAsking ? "Que ano é?" : null, answer: isAnswerSent ? "2026" : null, buzz, lockedTeams } });
}

describe("trivia, in every state a phone can be told about", () => {
  test("a guest can buzz only while the question is open and their team is not locked", async () => {
    await openApp(createWorld());
    for (const phase of PHASES) {
      for (const locked of LOCKED) {
        connect(triviaIn(phase, false, locked));
        expect(find("#buzzer") !== null, `${phase} ${locked}`).toBe(phase === "open" && !locked.includes(1));
        expect(find("#triviaPlay .narrator"), phase).toBeNull();
        expect(get("#triviaPlay").textContent?.includes("2026"), phase).toBe(phase === "revealed");
      }
    }
  });

  test("the host has exactly the buttons that make sense, and never the buzzer", async () => {
    await openApp(createWorld(), { host: true });
    for (const phase of PHASES) {
      connect(triviaIn(phase, true));
      const buttons = [...document.querySelectorAll("#triviaPlay button")].map(({ id }) => id);
      expect(buttons, phase).toEqual(HOST_BUTTONS[phase]);
    }
  });

  test("someone without a team is told what to do", async () => {
    await openApp(createWorld({ teams: 0, players: [{ id: "p1", name: "Ana", team: null }] }));
    connect(triviaIn("open", false));
    expect(find("#buzzer")).toBeNull();
    expect(get("#triviaPlay").textContent).toContain("Pede ao admin para sortear");
  });
});

describe("trivia, between the server and the phone", () => {
  test("a new round brings trivia to the stage, but a reconnection does not", async () => {
    await openApp(createWorld(), { tab: "wall" });
    const first = connect(triviaIn("idle", false));
    first.say(triviaIn("open", false));
    expect(document.body.dataset.stage).toBe("trivia");
    expect(get("#toast").textContent).toBe("A trivia começou. Vê em Jogos.");

    location.hash = "#play-mafia";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    first.close();
    await settle(1000);
    connect(triviaIn("open", false));
    expect(document.body.dataset.stage).toBe("mafia");
  });

  test("a double tap only counts once", async () => {
    await openApp(createWorld(), { host: true });
    const socket = connect(triviaIn("open", true));
    await settle(600);
    click("#triviaReveal");
    socket.say(triviaIn("revealed", true));
    click("#triviaNext");
    expect(socket.sentOf("trivia")).toHaveLength(1);
    await settle(600);
    click("#triviaNext");
    expect(socket.sentOf("trivia")).toHaveLength(2);
  });

  test("the buzz says which question it was for", async () => {
    await openApp(createWorld());
    const socket = connect(liveState({ trivia: { phase: "open", question: "Que ano é?", position: 4 } }));
    click("#buzzer");
    expect(socket.sentOf("buzz")).toEqual([{ type: "buzz", position: 4 }]);
  });
});

describe("the points", () => {
  const lit = (): string[] => [...document.querySelectorAll(".team.is-lit h2")].map(({ textContent }) => textContent ?? "");

  test("a draw lights every team in front, and not mine just for being mine", async () => {
    await openApp(createWorld(), { tab: "teams" });
    connect(liveState({ scores: [1, 4, 4] }));
    expect(lit()).toEqual(["Cuecas Azuis", "Pé Direito"]);
    connect(liveState({ scores: [0, 0, 0] }));
    expect(lit()).toEqual([]);
  });
});

describe("missions", () => {
  const mission = { type: "mission", text: "Diz abacaxi", status: "active", until: Date.parse("2026-12-31T22:00:00Z") } as const;

  test("the letter hides itself, and is never left for the next person", async () => {
    await openApp(createWorld());
    const socket = connect(liveState());
    click("#missionOpen");
    expect(socket.sentOf("mission")).toHaveLength(1);
    socket.say(mission);
    expect(get("#missionPlay").textContent).toContain("Diz abacaxi");
    await settle(20_000);
    expect(get("#missionPlay").textContent).not.toContain("Diz abacaxi");

    socket.say(mission);
    click("#me");
    get("#knownList button:nth-child(2)").click();
    await settle();
    connect(liveState());
    expect(find("#missionOpen")).not.toBeNull();
    expect(document.body.textContent).not.toContain("Diz abacaxi");
  });

  test("the name chosen to be released survives other people's news", async () => {
    await openApp(createWorld(), { host: true });
    const socket = connect(liveState({ host: true }));
    const select = get("#releasePlayer") as HTMLSelectElement;
    select.value = "p3";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    socket.say(liveState({ host: true, scores: [1, 0, 0] }));
    await settle(8000);
    expect(select.value).toBe("p3");
    click("#releaseBtn");
    expect(FakeSocket.last.sentOf("release")).toEqual([{ type: "release", player: "p3" }]);
  });
});

describe("who is connected", () => {
  test("everyone sees who would get the game while they wait for it", async () => {
    await openApp(createWorld(), { host: true });
    connect(liveState({ host: true, online: ["Ana", "Bruno"] }));
    for (const game of ["#sidesPlay", "#triviaPlay"]) {
      expect(get(`${game} .online`).textContent).toContain("Ligados agora (2): Ana, Bruno");
      expect(get(`${game} .online`).textContent).toContain("Por ligar: Carla, Duarte, Eva.");
    }
    connect(liveState({ host: false, online: ["Ana", "Carla"] }));
    expect(get("#sidesPlay .online").textContent).toContain("Ligados agora (2): Ana, Carla");
  });
});

describe("the connection", () => {
  test("a phone that cannot connect is told what to do, until it connects", async () => {
    await openApp(createWorld());
    expect(get("#sidesPlay").textContent).toContain("A ligar");
    await settle(8000);
    expect(get("#sidesPlay").textContent).toContain("usa os dados móveis");
    connect(liveState());
    expect(get("#sidesPlay").textContent).not.toContain("dados móveis");
  });

  test("a line that died in silence is dialled again", async () => {
    await openApp(createWorld());
    connect(liveState());
    await settle(15_000);
    expect(FakeSocket.all).toHaveLength(1);
    await settle(8000);
    expect(FakeSocket.all).toHaveLength(2);
  });

  test("a line that answers is left alone", async () => {
    await openApp(createWorld());
    const socket = connect(liveState());
    for (let minute = 0; minute < 5; minute += 1) {
      await settle(15_000);
      socket.say({ type: "pong" });
    }
    expect(FakeSocket.all).toHaveLength(1);
  });
});

describe("any evening", () => {
  const event = fc.oneof(
    fc.record({ kind: fc.constant("trivia" as const), phase: fc.constantFrom(...PHASES), locked: fc.constantFrom(...LOCKED) }),
    fc.record({ kind: fc.constant("network" as const), isUp: fc.boolean() }),
    fc.record({ kind: fc.constant("drop" as const) }),
    fc.record({ kind: fc.constant("tab" as const), tab: fc.constantFrom("party", "teams", "games", "wall") }),
    fc.record({ kind: fc.constant("wait" as const), ms: fc.integer({ min: 0, max: 20_000 }) }),
    fc.record({ kind: fc.constant("teams" as const), team: fc.constantFrom(1, 2, null) }),
  );
  type PartyEvent = typeof event extends fc.Arbitrary<infer T> ? T : never;

  test("a guest is never thrown out, never sees an answer early, and never holds a buzzer that does nothing", async () => {
    await fc.assert(fc.asyncProperty(fc.array(event, { maxLength: 12 }), async (events) => {
      FakeSocket.all = [];
      localStorage.clear();
      const world = createWorld();
      await openApp(world);
      for (const one of events) {
        await play(one, world);
        checkRules();
      }
      closeApp();
    }), { numRuns: 60 });
  }, 60_000);

  let told: ReturnType<typeof liveState> | null = null;

  async function play(one: PartyEvent, world: ReturnType<typeof createWorld>): Promise<void> {
    if (one.kind === "network") world.failure = one.isUp ? "" : "Failed to fetch";
    if (one.kind === "tab") click(`#t-${one.tab}`);
    if (one.kind === "wait") await settle(one.ms);
    if (one.kind === "teams") {
      world.party = { ...world.party, players: world.party.players.map((player) => (player.id === "p1" ? { ...player, team: one.team } : player)) };
    }
    if (one.kind === "drop") FakeSocket.last.close();
    if (one.kind === "trivia" && FakeSocket.last.readyState !== FakeSocket.CLOSED) {
      told = triviaIn(one.phase, false, one.locked);
      connect(told);
    }
  }

  function checkRules(): void {
    expect(find("#gate")).toBeNull();
    expect(get("#me").textContent).toBe("Ana");
    expect(document.querySelectorAll("main > section:not([hidden])")).toHaveLength(1);
    const isAnswerShown = get("#triviaPlay").querySelector(".answer") !== null;
    if (isAnswerShown) expect(told?.trivia.phase).toBe("revealed");
    if (find("#buzzer")) {
      expect(FakeSocket.last.readyState).toBe(FakeSocket.OPEN);
      expect(told?.trivia.phase).toBe("open");
    }
  }
});
