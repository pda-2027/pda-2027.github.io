import type { Call } from "./rpc.ts";
import type { Entry, EntryKind, Mission, PartyInfo, Player, Role } from "./types.ts";

interface Casting {
  readonly id: string;
  readonly role: Role;
  device?: string;
}

interface Assignment {
  readonly player: string;
  text: string;
  swapped: boolean;
  approved: boolean;
  device?: string;
}

interface Database {
  info: PartyInfo;
  teams: number;
  round: number;
  players: Player[];
  entries: Entry[];
  cast: Casting[];
  missions: Assignment[];
}

type Args = Readonly<Record<string, unknown>>;
type Procedure = (db: Database, args: Args) => unknown;

const KEY = "pda-demo";
const MISSIONS = ["Faz alguém rir", "Faz um brinde", "Ensina um passo de dança"] as const;
const WALL: readonly EntryKind[] = ["resolucao", "mensagem"];

/** Stands in for the database inside this browser, to try things out without publishing. */
export function createDemo(): Call {
  return async <T>(procedure: string, args: Args): Promise<T> => {
    const db = load();
    checkCodes(procedure, args);
    const run = PROCEDURES[procedure];
    if (!run) throw new Error("not_simulated");
    const result = run(db, args);
    localStorage.setItem(KEY, JSON.stringify(db));
    return result as T;
  };
}

function load(): Database {
  const empty: Database = { info: {}, teams: 0, round: 0, players: [], entries: [], cast: [], missions: [] };
  return { ...empty, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Database>) };
}

function checkCodes(procedure: string, args: Args): void {
  if ("p_code" in args && !matches(args.p_code, "demo")) throw new Error("codigo_invalido");
  const isHostOnly = "p_host" in args && procedure !== "pda_state";
  if (isHostOnly && !matches(args.p_host, "host")) throw new Error("anfitriao_invalido");
}

function matches(value: unknown, expected: string): boolean {
  return String(value ?? "").trim().toLowerCase() === expected;
}

const PROCEDURES: Readonly<Record<string, Procedure>> = {
  pda_state: (db, { p_host }) => describeParty(db, matches(p_host, "host")),
  pda_join: (db, { p_name }) => join(db, String(p_name)),
  pda_add: addEntry,
  pda_remove: remove,
  pda_draw: (db, { p_teams }) => {
    db.teams = Number(p_teams);
    db.players = shuffle(db.players).map((player, index) => ({ ...player, team: (index % db.teams) + 1 }));
  },
  pda_set_info: (db, { p_info }) => {
    db.info = p_info as PartyInfo;
  },
  pda_mafia_deal: (db, { p_players, p_mafia }) => dealRoles(db, p_players as string[], Number(p_mafia)),
  pda_mafia_end: (db) => {
    db.cast = [];
  },
  pda_mafia_role: (db, args) => open(db.cast.find(({ id }) => id === args.p_player), args, "sem_papel").role,
  pda_mafia_cast: (db, args) => {
    const narrator = db.cast.find(({ id, role }) => id === args.p_player && role === "narrador");
    open(narrator, args, "nao_narrador");
    return db.cast.filter((one) => one !== narrator).map(({ id, role, device }) => ({ id, role, seen: Boolean(device) }));
  },
  pda_mission_mine: (db, args) => describeMission(openMission(db, args)),
  pda_mission_swap: (db, args) => {
    const mission = openMission(db, args);
    if (mission.approved) throw new Error("missao_aprovada");
    if (mission.swapped) throw new Error("missao_ja_trocada");
    mission.text = pickMission(mission.text);
    mission.swapped = true;
    return describeMission(mission);
  },
  pda_mission_list: (db) => db.missions.map((mission) => ({ player: mission.player, ...describeMission(mission) })),
  pda_mission_approve: (db, { p_player }) => {
    const mission = db.missions.find(({ player, approved }) => player === p_player && !approved);
    if (!mission) throw new Error("missao_aprovada");
    mission.approved = true;
  },
  pda_mission_release: (db, { p_player }) => {
    delete db.missions.find(({ player }) => player === p_player)?.device;
  },
};

function describeParty(db: Database, isHost: boolean): object {
  const { info, teams, players, entries, round, cast } = db;
  const narrator = cast.find(({ role }) => role === "narrador")?.id ?? null;
  return {
    info, teams, players, host: isHost,
    entries: entries.filter(({ kind }) => isHost || WALL.includes(kind)),
    mafia: { round, narrator, players: cast.map(({ id }) => id).sort() },
  };
}

function join(db: Database, typed: string): Player {
  const name = typed.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 30) throw new Error("nome_invalido");
  const known = db.players.find((player) => matches(player.name, name.toLowerCase()));
  if (known) return known;
  const player: Player = { id: crypto.randomUUID(), name, team: smallestTeam(db) };
  db.players.push(player);
  return player;
}

function smallestTeam({ teams, players }: Database): number | null {
  if (!teams) return null;
  const sizes = Array.from({ length: teams }, (_, index) => players.filter(({ team }) => team === index + 1).length);
  return sizes.indexOf(Math.min(...sizes)) + 1;
}

function addEntry(db: Database, { p_player, p_kind, p_body }: Args): void {
  if (!db.players.some(({ id }) => id === p_player)) throw new Error("pessoa_desconhecida");
  const body = String(p_body).trim();
  if (body.length < 2) throw new Error("texto_invalido");
  db.entries.unshift({ id: crypto.randomUUID(), player: String(p_player), kind: p_kind as EntryKind, body });
}

function remove(db: Database, { p_what, p_id }: Args): void {
  if (p_what === "player") {
    db.players = db.players.filter(({ id }) => id !== p_id);
    db.entries = db.entries.filter(({ player }) => player !== p_id);
    db.missions = db.missions.filter(({ player }) => player !== p_id);
  } else {
    db.entries = db.entries.filter(({ id }) => id !== p_id);
  }
}

function dealRoles(db: Database, players: readonly string[], mafia: number): void {
  if (players.length < 2 * mafia + 3) throw new Error("poucos_jogadores");
  const roles: Role[] = ["narrador", ...Array<Role>(mafia).fill("mafia"), "anjo", "detetive"];
  db.round += 1;
  db.cast = shuffle(players).map((id, index) => ({ id, role: roles[index] ?? "soldadinho" }));
}

/** The first phone to open a role keeps it. */
function open(casting: Casting | undefined, { p_device }: Args, missing: string): Casting {
  if (!casting) throw new Error(missing);
  if (casting.device && casting.device !== p_device) throw new Error("papel_ocupado");
  casting.device = String(p_device);
  return casting;
}

/** Gives a mission to whoever has none. The first phone to open it keeps it. */
function openMission(db: Database, { p_player, p_device }: Args): Assignment {
  if (!db.players.some(({ id }) => id === p_player)) throw new Error("pessoa_desconhecida");
  let mission = db.missions.find(({ player }) => player === p_player);
  if (!mission) {
    mission = { player: String(p_player), text: pickMission(), swapped: false, approved: false };
    db.missions.push(mission);
  }
  if (mission.device && mission.device !== p_device) throw new Error("missao_ocupada");
  mission.device = String(p_device);
  return mission;
}

function describeMission({ text, swapped, approved }: Assignment): Mission {
  return { text, swapped, approved };
}

function pickMission(old = ""): string {
  return shuffle(MISSIONS.filter((text) => text !== old))[0] ?? old;
}

function shuffle<T>(items: readonly T[]): T[] {
  return items.map((item) => ({ item, order: Math.random() })).sort((a, b) => a.order - b.order).map(({ item }) => item);
}
