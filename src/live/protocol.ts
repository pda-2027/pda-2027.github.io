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

export interface LiveState {
  readonly type: "state";
  readonly host: boolean;
  readonly trivia: TriviaState;
  readonly scores: readonly number[];
  readonly missionsOn: boolean;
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
  readonly player: string;
  readonly device: string;
}

export type PhoneMessage =
  | { readonly type: "ping" }
  | (Identity & { readonly type: "hello" })
  | { readonly type: "buzz"; readonly position: number }
  | { readonly type: "trivia"; readonly step: TriviaStep; readonly position: number }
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
};

/** The sentence for a refusal, or nothing when the player does not need to know. */
export function explainRefusal(code: string): string {
  return REFUSALS[code] ?? "";
}
