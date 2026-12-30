import type { Identity, PhoneMessage, ServerMessage } from "./protocol.ts";

const FIRST_RETRY_MS = 1000;
const LONGEST_RETRY_MS = 20_000;
const ANSWER_TIMEOUT_MS = 8000;
const HEARTBEAT_MS = 15_000;

type Timer = ReturnType<typeof setTimeout> | undefined;

interface Listener {
  onMessage(message: ServerMessage): void;
  onDrop(): void;
}

/** Keeps one phone connected to the party, and reconnects by itself when the network fails. */
export class Connection {
  readonly #url: string;
  readonly #listener: Listener;
  readonly #heartbeat: ReturnType<typeof setInterval>;
  #socket: WebSocket | null = null;
  #identity: Identity | null = null;
  #failures = 0;
  #retryTimer: Timer;
  #answerTimer: Timer;

  constructor(url: string, listener: Listener) {
    this.#url = url;
    this.#listener = listener;
    this.#heartbeat = setInterval(() => this.send({ type: "ping" }), HEARTBEAT_MS);
  }

  /** Says who is on this phone. `null` leaves the party. */
  identify(identity: Identity | null): void {
    this.#identity = identity;
    if (!identity) this.#hangUp();
    else if (this.#isOpen()) this.#sayHello(identity);
    else if (!this.#socket) this.#dial();
  }

  /** Phones cut connections in the background, so check as soon as the screen is back. */
  wake(): void {
    if (!this.#identity) return;
    if (this.#isOpen()) this.#sayHello(this.#identity);
    else this.#redial();
  }

  send(message: PhoneMessage): boolean {
    if (!this.#socket || !this.#isOpen()) return false;
    this.#socket.send(JSON.stringify(message));
    this.#expectAnswer();
    return true;
  }

  close(): void {
    clearInterval(this.#heartbeat);
    this.identify(null);
  }

  /** The server answers everything. Silence means the connection died without telling anyone. */
  #expectAnswer(): void {
    this.#answerTimer ??= setTimeout(() => this.#redial(), ANSWER_TIMEOUT_MS);
  }

  #stopWaiting(): void {
    clearTimeout(this.#answerTimer);
    this.#answerTimer = undefined;
  }

  #isOpen(): boolean {
    return this.#socket?.readyState === WebSocket.OPEN;
  }

  #dial(): void {
    clearTimeout(this.#retryTimer);
    const socket = new WebSocket(this.#url);
    this.#socket = socket;
    socket.onopen = () => this.#identity && this.#sayHello(this.#identity);
    socket.onmessage = ({ data }: MessageEvent<string>) => this.#receive(JSON.parse(data) as ServerMessage);
    socket.onclose = () => this.#dropped(socket);
  }

  #sayHello(identity: Identity): void {
    this.send({ type: "hello", ...identity });
  }

  #receive(message: ServerMessage): void {
    this.#stopWaiting();
    if (message.type === "state") this.#failures = 0;
    if (message.type === "refused" && message.code === "sem_ligacao") this.#retryLater(() => this.wake());
    this.#listener.onMessage(message);
  }

  #dropped(socket: WebSocket): void {
    if (socket !== this.#socket) return;
    this.#socket = null;
    this.#stopWaiting();
    this.#listener.onDrop();
    if (this.#identity) this.#retryLater(() => this.#dial());
  }

  /** Waits longer each time, at random, so all the phones do not come back at once. */
  #retryLater(retry: () => void): void {
    const longest = Math.min(LONGEST_RETRY_MS, FIRST_RETRY_MS * 2 ** this.#failures);
    this.#failures += 1;
    clearTimeout(this.#retryTimer);
    this.#retryTimer = setTimeout(retry, longest * (0.5 + Math.random() / 2));
  }

  /** The old line is dead, so nothing on screen may look as if it still worked. */
  #redial(): void {
    this.#hangUp();
    this.#listener.onDrop();
    this.#dial();
  }

  #hangUp(): void {
    clearTimeout(this.#retryTimer);
    this.#stopWaiting();
    const socket = this.#socket;
    this.#socket = null;
    socket?.close();
  }
}
