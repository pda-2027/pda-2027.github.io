import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { keepNewestVersion } from "../src/ui/newest-version.ts";

const pageWith = (script: string): string => `<!doctype html><script type="module" src="${script}"></script>`;
const reload = vi.fn();
let published = pageWith("./old.js");
let stop = (): void => undefined;

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  published = pageWith("./old.js");
  document.body.innerHTML = `<script type="module" src="./old.js"></script><textarea></textarea>`;
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(published))));
  stop = keepNewestVersion(reload);
});
afterEach(() => {
  stop();
  reload.mockClear();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const wait = (): Promise<unknown> => vi.advanceTimersByTimeAsync(60_000);

test("stays put while nothing new is published", async () => {
  await wait();
  expect(reload).not.toHaveBeenCalled();
});

test("reloads for a new version, but only once", async () => {
  published = pageWith("./new.js");
  await wait();
  await wait();
  expect(reload).toHaveBeenCalledTimes(1);
});

test("checks as soon as the screen is back", async () => {
  published = pageWith("./new.js");
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(0);
  expect(reload).toHaveBeenCalledTimes(1);
});

test("waits for whoever is writing", async () => {
  published = pageWith("./new.js");
  const field = document.querySelector("textarea");
  if (!field) throw new Error("no field");
  field.value = "Bom ano";
  await wait();
  expect(reload).not.toHaveBeenCalled();
  field.value = "";
  await wait();
  expect(reload).toHaveBeenCalledTimes(1);
});

test("waits for the clock of the words game", async () => {
  published = pageWith("./new.js");
  document.body.insertAdjacentHTML("beforeend", `<button class="timer" data-phase="running"></button>`);
  await wait();
  expect(reload).not.toHaveBeenCalled();
  document.querySelector(".timer")?.setAttribute("data-phase", "over");
  await wait();
  expect(reload).toHaveBeenCalledTimes(1);
});

test("ignores an error page and a network that is down", async () => {
  published = "<h1>404</h1>";
  await wait();
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
  await wait();
  expect(reload).not.toHaveBeenCalled();
});
