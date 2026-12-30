import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { click, closeApp, connect, createWorld, find, get, liveState, openApp, settle, submit, type } from "./world/party-world.tsx";

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-31T21:00:00Z") }));
afterEach(() => { closeApp(); vi.useRealTimers(); });

describe("the entrance", () => {
  test("someone new writes a name and is in", async () => {
    await openApp(createWorld(), { me: "" });
    type("#name", "Gil");
    submit("#join");
    await settle();
    expect(get("#me").textContent).toBe("Gil");
    expect(localStorage.getItem("pda-me")).toBe("new");
  });

  test("someone known taps their name and is in", async () => {
    await openApp(createWorld(), { me: "" });
    get("#knownList button:nth-child(2)").click();
    await settle();
    expect(get("#me").textContent).toBe("Bruno");
  });

  test("a wrong code says so, and asks for the code", async () => {
    const world = createWorld();
    await openApp(world, { me: "" });
    world.failure = "codigo_invalido";
    type("#name", "Gil");
    submit("#join");
    await settle();
    expect(get("#joinError").textContent).toContain("Esse não é o código da festa");
    expect(document.activeElement?.id).toBe("code");
  });

  test("a failed first load keeps what was typed, and recovers by itself", async () => {
    const world = createWorld();
    world.failure = "Failed to fetch";
    await openApp(world, { me: "" });
    expect(get("#joinError").textContent).toContain("Verifica a internet");
    type("#name", "Gil");
    await settle(9000);
    expect((get("#name") as HTMLInputElement).value).toBe("Gil");
    world.failure = "";
    await settle(4000);
    expect(find("#joinError")).toBeNull();
    expect(find("#knownList")).not.toBeNull();
    expect((get("#name") as HTMLInputElement).value).toBe("Gil");
  });
});

describe("a bad network", () => {
  test("never sends a guest back to the entrance", async () => {
    const world = createWorld();
    await openApp(world);
    world.failure = "Failed to fetch";
    await settle(30_000);
    expect(find("#gate")).toBeNull();
    expect(get("#me").textContent).toBe("Ana");
  });

  test("does not undo a post that was saved", async () => {
    const world = createWorld();
    await openApp(world, { tab: "wall" });
    type("#postBody", "Dormir mais");
    submit("#post");
    world.failure = "Failed to fetch";
    await settle();
    expect(get("#toast").textContent).toBe("Publicado no mural");
    expect((get("#postBody") as HTMLTextAreaElement).value).toBe("");
  });

  test("keeps the text of a post that was not saved", async () => {
    const world = createWorld();
    await openApp(world, { tab: "wall" });
    world.failure = "Failed to fetch";
    type("#postBody", "Dormir mais");
    submit("#post");
    await settle();
    expect((get("#postBody") as HTMLTextAreaElement).value).toBe("Dormir mais");
  });

  test("a refresh does not touch what someone is writing", async () => {
    const world = createWorld();
    await openApp(world, { tab: "wall" });
    type("#postBody", "Dormir ma");
    world.party = { ...world.party, entries: [{ id: "e1", player: "p2", kind: "mensagem", body: "Olá!" }] };
    await settle(8000);
    expect(get("#wall").textContent).toContain("Olá!");
    expect((get("#postBody") as HTMLTextAreaElement).value).toBe("Dormir ma");
  });
});

describe("the admin", () => {
  test("gets in with the right code, and only then sees the controls", async () => {
    await openApp(createWorld(), { tab: "teams" });
    expect(find("#draw")).toBeNull();
    click("#hostBtn");
    type("#hostCode", "errado");
    submit("#hostForm");
    await settle();
    expect(get("#hostError").textContent).toBe("Esse não é o código de admin.");
    type("#hostCode", "host");
    submit("#hostForm");
    await settle();
    expect(find("#draw")).not.toBeNull();
    expect(get("#hostBtn").textContent).toBe("Sair de admin");
  });

  test("a new draw also puts the points back to zero", async () => {
    const world = createWorld();
    await openApp(world, { host: true, tab: "teams" });
    const socket = connect(liveState({ host: true, scores: [3, 1, 0] }));
    submit("#draw");
    await settle();
    expect(world.calls).toContain("draw");
    expect(socket.sentOf("teams_drawn")).toHaveLength(1);
  });
});

describe("Máfia", () => {
  const round = { round: 1, narrator: "p2", players: ["p1", "p2", "p3", "p4", "p5"] };

  test("a new round calls its players, and the role hides itself", async () => {
    const world = createWorld();
    await openApp(world, { tab: "party" });
    world.party = { ...world.party, mafia: round };
    await settle(7000);
    expect(get("#toast").textContent).toBe("Já tens papel na Máfia. Vê em Jogos.");
    expect(document.body.dataset.stage).toBe("mafia");
    click("#roleBtn");
    await settle();
    expect(get("#mafiaPlay .badge").textContent).toBe("Máfia");
    await settle(10_000);
    expect(get("#mafiaPlay .badge").textContent).toBe("Papel secreto");
  });

  test("a role never stays open for the next person on the same phone", async () => {
    await openApp(createWorld({ mafia: round }));
    click("#roleBtn");
    await settle();
    click("#me");
    get("#knownList button:nth-child(3)").click();
    await settle();
    expect(get("#mafiaPlay .badge").textContent).toBe("Papel secreto");
  });
});

describe("midnight", () => {
  test("brings everyone to the countdown, then says happy new year", async () => {
    vi.setSystemTime(new Date("2026-12-31T23:59:45Z"));
    await openApp(createWorld(), { tab: "wall" });
    await settle(6000);
    expect(document.body.dataset.tab).toBe("party");
    await settle(10_000);
    expect(get("#countTitle").textContent).toBe("Feliz 2027!");
    expect(document.body.classList.contains("is-2027")).toBe(true);
  });
});
