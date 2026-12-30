import type { CastMember, Role } from "../party/types.ts";

type SecretRole = Exclude<Role, "narrador">;

// No colour per role, so nobody can guess it from across the room.
export const ROLES: Readonly<Record<SecretRole, { readonly name: string; readonly text: string }>> = {
  mafia: { name: "Máfia", text: "À noite, acordas com a máfia e escolhem em silêncio quem eliminar. De dia, disfarça." },
  anjo: { name: "Anjo", text: "À noite, escolhes uma pessoa para proteger. Se a máfia a atacar, ela salva-se." },
  detetive: { name: "Detetive", text: "À noite, apontas para uma pessoa e o narrador diz-te se ela é da máfia." },
  soldadinho: { name: "Soldadinho", text: "À noite, dormes. De dia, descobre quem é da máfia e convence os outros." },
};

export const ROLE_ORDER = Object.keys(ROLES) as SecretRole[];
export const MAFIA_COUNTS = [1, 2, 3, 4, 5, 6] as const;

/** One for every four players, not counting the narrator, rounded down. The host can change it. */
export function suggestMafia(people: number): number {
  return Math.max(1, Math.floor((people - 1) / 4));
}

/** The narrator, an angel, a detective, and more townspeople than mafia. */
export function hasEnoughPeople(people: number, mafia: number): boolean {
  return people >= 2 * mafia + 3;
}

export function sortByRole(cast: readonly CastMember[]): CastMember[] {
  return ROLE_ORDER.flatMap((role) => cast.filter((member) => member.role === role));
}

export function roleName(role: Role): string {
  return role === "narrador" ? "Narrador" : ROLES[role].name;
}

export function roleText(role: Role): string {
  return role === "narrador" ? "" : ROLES[role].text;
}
