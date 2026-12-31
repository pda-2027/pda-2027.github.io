/** What the live server and the phones say to each other. The server's side is party-live/src/messages.ts and view.ts. */
export type TriviaPhase = "idle" | "open" | "buzzed" | "revealed" | "finished";
export type TriviaStep = "start" | "right" | "wrong" | "reveal" | "next" | "stop";
export type MissionOutcome = "done" | "caught";

export interface Buzz {
  readonly player: string;
  readonly name: string;
  readonly team: number;
}

export interface TriviaState {
  readonly phase: TriviaPhase;
  readonly position: number;
  readonly total: number;
  readonly question: string | null;
  readonly answer: string | null;
  readonly buzz: Buzz | null;
  readonly lockedTeams: readonly number[];
}

export type Side = "left" | "right";
export type SidesPhase = "idle" | "open" | "revealed" | "finished";
export type SidesStep = "start" | "next" | "stop";

/** The names on each side, and of those who let the time run out. */
export interface SidesResult {
  readonly left: readonly string[];
  readonly right: readonly string[];
  readonly missing: readonly string[];
}

export interface SidesState {
  readonly phase: SidesPhase;
  readonly round: number;
  readonly total: number;
  readonly question: string;
  readonly left: string;
  readonly right: string;
  readonly remainingMs: number;
  readonly lengthMs: number;
  readonly votes: number;
  readonly mine: Side | null;
  /** Whether this phone's person has to pay if they do not vote. */
  readonly isIn: boolean;
  readonly result: SidesResult | null;
  /** Every question of the game, once it is over. */
  readonly past: readonly SidesResult[];
}

/** What can fill every phone at once. */
export type StageGame = "trivia" | "words" | "sides" | "mafia" | "winners";

/** The clock of the words game. */
export interface ClockState {
  /** Tells one run from the next, or nothing while it is stopped. */
  readonly endsAt: number | null;
  /** Zero once the time is up. */
  readonly remainingMs: number;
}

export interface LiveState {
  readonly type: "state";
  readonly host: boolean;
  /** The game every phone has to show, or nothing. */
  readonly stage: StageGame | null;
  readonly trivia: TriviaState;
  readonly sides: SidesState;
  readonly clock: ClockState;
  readonly scores: readonly number[];
  readonly missionsOn: boolean;
  /** The names of who is connected right now. */
  readonly online: readonly string[];
}

export interface Mission {
  readonly type: "mission";
  readonly text: string;
  readonly status: "active" | MissionOutcome;
  readonly until: number;
}

export type ServerMessage =
  | LiveState
  | Mission
  | { readonly type: "notice"; readonly text: string }
  | { readonly type: "refused"; readonly code: string }
  | { readonly type: "pong" };

export interface Identity {
  readonly code: string;
  readonly hostCode: string;
  /** Empty for a TV, which watches and never plays. */
  readonly player: string;
  readonly device: string;
}

export type PhoneMessage =
  | { readonly type: "ping" }
  | (Identity & { readonly type: "hello" })
  | { readonly type: "buzz"; readonly position: number }
  | { readonly type: "vote"; readonly side: Side; readonly round: number }
  | { readonly type: "sides"; readonly step: SidesStep; readonly round: number }
  | { readonly type: "trivia"; readonly step: TriviaStep; readonly position: number }
  | { readonly type: "stage"; readonly game: StageGame | null }
  | { readonly type: "clock"; readonly on: boolean }
  | { readonly type: "score"; readonly team: number; readonly delta: 1 | -1 }
  | { readonly type: "score_reset" | "teams_drawn" | "mission" }
  | { readonly type: "mission_end"; readonly outcome: MissionOutcome }
  | { readonly type: "missions"; readonly on: boolean }
  | { readonly type: "release"; readonly player: string };

/** The codes are the live server's own, and the sentences are for the guests. */
const REFUSALS: Readonly<Record<string, string>> = {
  aparelho_diferente: "Este nome já joga noutro telemóvel. Pede ao admin para o libertar.",
  apresentador: "Quem está como admin vê as respostas, por isso não pode carregar.",
  equipa_bloqueada: "A tua equipa já falhou esta pergunta.",
  missao_terminada: "Essa missão já acabou. Vê a próxima.",
  missoes_desligadas: "As missões estão desligadas.",
  sem_sessao: "Ainda estamos a ligar. Tenta outra vez.",
  sem_equipas: "Falta sortear as equipas.",
  tarde_demais: "Alguém foi mais rápido.",
  votacao_fechada: "O tempo acabou.",
};

/** The sentence for a refusal, or nothing when the player does not need to know. */
export function explainRefusal(code: string): string {
  return REFUSALS[code] ?? "";
}
