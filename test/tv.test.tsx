import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FakeSocket } from "./world/fake-socket.ts";
import { click, closeApp, connect, createWorld, find, get, liveState, openApp, settle } from "./world/party-world.tsx";

const RESULT = { left: ["Ana"], right: ["Bruno", "Carla"], missing: ["Eva"] };
const ROUND = { question: "Sexo no banho", left: "Incrível", right: "Sobrevalorizado", total: 10, remainingMs: 15_000 } as const;

function goTo(hash: string): void {
  location.hash = hash;
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-31T21:00:00Z") }));
afterEach(() => { goTo(""); closeApp(); vi.useRealTimers(); });

async function openTv(host = false): Promise<void> {
  await openApp(createWorld(), { host });
  connect(liveState());
  goTo("#tv");
  await settle();
}

describe("the TV", () => {
  test("introduces itself as nobody, without the host's code", async () => {
    await openTv(true);
    expect(FakeSocket.last.sentOf("hello").at(-1)).toMatchObject({ code: "demo", hostCode: "", player: "" });
  });

  test("invites people in between games, and has no phone controls", async () => {
    await openTv();
    connect(liveState({ online: ["Ana", "Bruno"] }));
    expect(find(".qr path")).not.toBeNull();
    expect(get(".tv-online").textContent).toContain("Ana, Bruno");
    expect(find("#app")).toBeNull();
  });

  test("shows each game as it happens, with nothing to press", async () => {
    await openTv();
    const trivia = { question: "Que ano é?", total: 15 };
    connect(liveState({ stage: "trivia", trivia: { ...trivia, phase: "buzzed", buzz: { player: "p2", name: "Bruno", team: 2 } } }));
    expect(get(".tv-buzz").textContent).toContain("Bruno");
    connect(liveState({ stage: "trivia", trivia: { ...trivia, phase: "revealed", answer: "2026" } }));
    expect(get(".tv .answer").textContent).toBe("2026");
    connect(liveState({ stage: "sides", sides: { ...ROUND, phase: "revealed", result: RESULT } }));
    expect(get(".tv .side--right").textContent).toBe("67%SobrevalorizadoBruno, Carla");
    expect(document.querySelectorAll(".tv main button")).toHaveLength(0);
  });

  test("goes back to being a phone, in the game that is on", async () => {
    await openTv();
    connect(liveState({ stage: "sides", sides: { ...ROUND, phase: "open" } }));
    goTo("#board");
    await settle();
    expect(find("#tv")).toBeNull();
    connect(liveState({ stage: "sides", sides: { ...ROUND, phase: "open" } }));
    expect(document.body.dataset).toMatchObject({ tab: "games", stage: "sides" });
  });

  test("shows the countdown over any game at midnight", async () => {
    vi.setSystemTime(new Date("2026-12-31T23:59:40Z"));
    await openTv();
    connect(liveState({ stage: "sides", sides: { ...ROUND, phase: "open" } }));
    expect(find(".tv-lobby")).toBeNull();
    await settle(12_000);
    expect(find(".tv-lobby.is-finale")).not.toBeNull();
  });
});

describe("the endings", () => {
  test("De Que Lado Estás? says who stood out", async () => {
    await openApp(createWorld());
    connect(liveState({ stage: "sides", sides: { phase: "finished", past: [RESULT, RESULT] } }));
    expect(get("#ending").textContent).toContain("Almas gémeasBruno e CarlaVotaram igual em 2 de 2");
    expect(get("#ending").textContent).toContain("Quem mais pagouAna e EvaPagou 2 vezes");
  });

  test("the host announces the winners, and everyone sees them", async () => {
    await openApp(createWorld(), { host: true, tab: "teams" });
    const socket = connect(liveState({ host: true, scores: [3, 5, 1] }));
    click("#announce");
    expect(socket.sentOf("stage")).toEqual([{ type: "stage", game: "winners" }]);
    socket.say(liveState({ host: true, stage: "winners", scores: [3, 5, 1] }));
    expect(get("#winnersPlay").textContent).toContain("Cuecas AzuisBruno, Eva");
    expect(get("#winnersPlay").textContent).toContain("Pé Direito serve o champanhe!");
    click("#end-winners");
    expect(socket.sentOf("stage").at(-1)).toEqual({ type: "stage", game: null });
  });
});
