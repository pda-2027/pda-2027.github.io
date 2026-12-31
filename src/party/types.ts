export interface Player {
  readonly id: string;
  readonly name: string;
  readonly team: number | null;
}

/** Written as the database stores them. */
export type WallKind = "resolucao" | "mensagem";
export type EntryKind = WallKind | "palavras";

export interface Entry {
  readonly id: string;
  readonly player: string;
  readonly kind: EntryKind;
  readonly body: string;
}

export interface MafiaRound {
  readonly round: number;
  readonly narrator: string | null;
  readonly players: readonly string[];
}

export interface PartyInfo {
  readonly place?: string;
  readonly address?: string;
  readonly time?: string;
  readonly plan?: string;
  readonly notes?: string;
}

export interface PartyData {
  readonly info: PartyInfo | null;
  readonly teams: number;
  readonly players: readonly Player[];
  readonly entries: readonly Entry[];
  readonly host: boolean;
  readonly mafia?: MafiaRound;
}

/** Written as the database stores them. */
export type Role = "narrador" | "mafia" | "anjo" | "detetive" | "soldadinho";

export interface CastMember {
  readonly id: string;
  readonly role: Role;
  readonly seen: boolean;
}

/** One for the whole night, which its owner can swap once. */
export interface Mission {
  readonly text: string;
  readonly swapped: boolean;
  readonly approved: boolean;
}

export interface GivenMission extends Mission {
  readonly player: string;
}
