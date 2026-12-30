import { toast } from "../shared/dom.js";
import { Connection } from "./connection.js";
import { MissionView } from "./mission-view.js";
import { explainRefusal } from "./refusals.js";

/** What this phone knows about the live games, kept in step with the server. */
export class Session {
  #screen;
  #connection;
  #mission = new MissionView(() => this.#draw());
  #party = null;
  #state = null;

  constructor(url, screen) {
    this.#screen = screen;
    this.#connection = new Connection(url, {
      onMessage: (message) => this.#receive(message),
      onDrop: () => this.#setState(null),
    });
  }

  /** The app says who is on this phone and who is at the party. */
  meetParty(party) {
    const before = this.#party;
    if (party.me?.id !== before?.me?.id) this.#mission.clear();
    this.#party = party;
    const hasNews = JSON.stringify(guestsOf(party)) !== JSON.stringify(guestsOf(before));
    if (hasNews || !this.#state) this.#connection.identify(identityOf(party));
    this.#setState(party.me ? this.#state : null);
  }

  wake() {
    this.#connection.wake();
  }

  /** New teams start level, and nobody is locked out of the question on screen. */
  restartForNewTeams() {
    this.#send({ type: "teams_drawn" });
  }

  #receive(message) {
    switch (message.type) {
      case "state":
        return this.#setState(message);
      case "mission":
        this.#mission.show(message);
        return this.#draw();
      case "notice":
        return toast(message.text);
      case "refused":
        return toastRefusal(message.code);
    }
  }

  #setState(state) {
    this.#state = state;
    this.#draw();
  }

  #send(message) {
    const isSent = this.#connection.send(message);
    if (!isSent) toast("Sem ligação aos jogos. Já estamos a tentar outra vez.");
    return isSent;
  }

  #draw() {
    this.#screen.draw(this.#state && {
      party: this.#party,
      state: this.#state,
      mission: this.#mission.current,
      send: (message) => this.#send(message),
      hide: () => this.#mission.hide(),
    });
  }
}

function identityOf({ code, hostCode, device, me }) {
  return me ? { code, hostCode, device, player: me.id } : null;
}

/** What the live server needs to hear about. New posts on the wall are not its business. */
function guestsOf(party) {
  return party && { identity: identityOf(party), players: party.players, teams: party.teams };
}

function toastRefusal(code) {
  const sentence = explainRefusal(code);
  if (sentence) toast(sentence);
}
