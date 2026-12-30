import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { click, closeApp, createWorld, find, get, openApp, settle, submit, type } from "./world/party-world.tsx";

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-31T21:00:00Z") }));
afterEach(() => { closeApp(); vi.useRealTimers(); });

describe("words in 30 seconds", () => {
  test("is on the board, next to the other games", async () => {
    await openApp(createWorld());
    const tiles = [...document.querySelectorAll("#lobby a")].map((tile) => tile.getAttribute("href"));
    expect(tiles).toEqual(["#play-trivia", "#play-words", "#play-sides", "#play-mafia", "#play-missions"]);
  });

  test("a guest sends a category and is told only the host sees it", async () => {
    const world = createWorld();
    await openApp(world);
    type("#newIdea", "Marcas de carros");
    submit("#game-words form");
    await settle();
    expect(world.calls).toContain("add");
    expect(get("#toast").textContent).toContain("Só o admin a vê");
    expect(find("#ideas")).toBeNull();
  });

  test("the host reads the categories that arrive", async () => {
    await openApp(createWorld({ entries: [{ id: "e1", player: "p2", kind: "palavras", body: "Marcas de carros" }] }), { host: true });
    expect(get("#ideas").textContent).toContain("Marcas de carros");
    expect(get("#ideas").textContent).toContain("Bruno");
  });

  test("the clock runs for 30 seconds and says when time is up", async () => {
    await openApp(createWorld());
    expect(get(".timer-number").textContent).toBe("30");
    click(".timer");
    await settle(10_000);
    expect(get(".timer-number").textContent).toBe("20");
    await settle(20_100);
    expect(get(".timer-number").textContent).toBe("Tempo!");
  });
});
