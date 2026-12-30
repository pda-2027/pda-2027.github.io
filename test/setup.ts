import { beforeEach, vi } from "vitest";
import { FakeSocket } from "./world/fake-socket.ts";

// No database address: the app runs on its own pretend one, inside this test.
Object.assign(window, { PDA_CONFIG: { liveUrl: "ws://live.test/live", midnight: "2027-01-01T00:00:00Z" } });

class NoResize {
  observe(): void {}
  disconnect(): void {}
}

vi.stubGlobal("WebSocket", FakeSocket);
vi.stubGlobal("ResizeObserver", NoResize);
vi.stubGlobal("matchMedia", () => ({ matches: true }));
vi.stubGlobal("scrollTo", () => undefined);
vi.stubGlobal("confirm", () => true);
Object.assign(document, { fonts: { ready: Promise.resolve() } });
HTMLCanvasElement.prototype.getContext = () => null;
HTMLDialogElement.prototype.showModal = function show(): void { this.open = true; };
HTMLDialogElement.prototype.close = function close(): void { this.open = false; };

beforeEach(() => {
  localStorage.clear();
  FakeSocket.all = [];
  location.hash = "";
});
