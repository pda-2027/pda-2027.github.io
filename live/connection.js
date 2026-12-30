const FIRST_RETRY_MS = 1000;
const LONGEST_RETRY_MS = 20000;
const ANSWER_TIMEOUT_MS = 8000;
const HEARTBEAT_MS = 15000;
// Written exactly as the server expects it, so it can answer without waking up.
const PING = { type: "ping" };

/** Keeps one phone connected to the party, and reconnects by itself when the network fails. */
export class Connection {
  #url;
  #onMessage;
  #onDrop;
  #socket = null;
  #identity = null;
  #failures = 0;
  #retryTimer;
  #answerTimer;

  constructor(url, { onMessage, onDrop }) {
    this.#url = url;
    this.#onMessage = onMessage;
    this.#onDrop = onDrop;
    setInterval(() => this.send(PING), HEARTBEAT_MS);
  }

  /** Says who is on this phone. `null` leaves the party. */
  identify(identity) {
    this.#identity = identity;
    if (!identity) return this.#hangUp();
    if (this.#isOpen()) return this.#sayHello();
    if (!this.#socket) this.#dial();
  }

  /** Phones cut connections in the background, so check as soon as the screen is back. */
  wake() {
    if (!this.#identity) return;
    if (this.#isOpen()) this.#sayHello();
    else this.#redial();
  }

  send(message) {
    if (!this.#isOpen()) return false;
    this.#socket.send(JSON.stringify(message));
    this.#expectAnswer();
    return true;
  }

  /** The server answers everything. Silence means the connection died without telling anyone. */
  #expectAnswer() {
    this.#answerTimer ??= setTimeout(() => this.#redial(), ANSWER_TIMEOUT_MS);
  }

  #stopWaiting() {
    clearTimeout(this.#answerTimer);
    this.#answerTimer = undefined;
  }

  #isOpen() {
    return this.#socket?.readyState === WebSocket.OPEN;
  }

  #dial() {
    clearTimeout(this.#retryTimer);
    const socket = new WebSocket(this.#url);
    this.#socket = socket;
    socket.onopen = () => this.#sayHello();
    socket.onmessage = (event) => this.#receive(JSON.parse(event.data));
    socket.onclose = () => this.#dropped(socket);
  }

  #sayHello() {
    this.send({ type: "hello", ...this.#identity });
  }

  #receive(message) {
    this.#stopWaiting();
    if (message.type === "state") this.#failures = 0;
    if (message.code === "sem_ligacao") this.#retryLater(() => this.wake());
    this.#onMessage(message);
  }

  #dropped(socket) {
    if (socket !== this.#socket) return;
    this.#socket = null;
    this.#stopWaiting();
    this.#onDrop();
    if (this.#identity) this.#retryLater(() => this.#dial());
  }

  /** Waits longer each time, at random, so all the phones do not come back at once. */
  #retryLater(retry) {
    const longest = Math.min(LONGEST_RETRY_MS, FIRST_RETRY_MS * 2 ** this.#failures);
    this.#failures += 1;
    clearTimeout(this.#retryTimer);
    this.#retryTimer = setTimeout(retry, longest * (0.5 + Math.random() / 2));
  }

  #redial() {
    this.#hangUp();
    this.#dial();
  }

  #hangUp() {
    clearTimeout(this.#retryTimer);
    this.#stopWaiting();
    const socket = this.#socket;
    this.#socket = null;
    socket?.close();
  }
}
