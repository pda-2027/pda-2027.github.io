import { config } from "../config.ts";
import { createDemo } from "./demo.ts";
import { createRpc, type Call } from "./rpc.ts";
import type { CastMember, EntryKind, GivenMission, Mission, PartyData, PartyInfo, Player, Role } from "./types.ts";

export interface Phone {
  readonly code: string;
  readonly player: string;
  readonly device: string;
}

export interface PartyApi {
  read(code: string, hostCode: string): Promise<PartyData>;
  join(code: string, name: string): Promise<Player>;
  add(code: string, player: string, kind: EntryKind, body: string): Promise<unknown>;
  remove(hostCode: string, what: "player" | "entry", id: string): Promise<unknown>;
  draw(hostCode: string, teams: number): Promise<unknown>;
  saveInfo(hostCode: string, info: PartyInfo): Promise<unknown>;
  dealRoles(hostCode: string, players: readonly string[], mafia: number): Promise<unknown>;
  endRound(hostCode: string): Promise<unknown>;
  readRole(phone: Phone): Promise<Role>;
  readCast(phone: Phone): Promise<readonly CastMember[]>;
  /** The first look gives the person a mission, and keeps it on that phone. */
  readMission(phone: Phone): Promise<Mission>;
  swapMission(phone: Phone): Promise<Mission>;
  listMissions(hostCode: string): Promise<readonly GivenMission[]>;
  approveMission(hostCode: string, player: string): Promise<unknown>;
  releaseMission(hostCode: string, player: string): Promise<unknown>;
}

export const isDemo = !config.supabaseUrl || !config.supabaseKey;

export function createApi(call: Call = connect()): PartyApi {
  return {
    read: (code, hostCode) => call("pda_state", { p_code: code, p_host: hostCode }),
    join: (code, name) => call("pda_join", { p_code: code, p_name: name }),
    add: (code, player, kind, body) => call("pda_add", { p_code: code, p_player: player, p_kind: kind, p_body: body }),
    remove: (hostCode, what, id) => call("pda_remove", { p_host: hostCode, p_what: what, p_id: id }),
    draw: (hostCode, teams) => call("pda_draw", { p_host: hostCode, p_teams: teams }),
    saveInfo: (hostCode, info) => call("pda_set_info", { p_host: hostCode, p_info: info }),
    dealRoles: (hostCode, players, mafia) => call("pda_mafia_deal", { p_host: hostCode, p_players: players, p_mafia: mafia }),
    endRound: (hostCode) => call("pda_mafia_end", { p_host: hostCode }),
    readRole: (phone) => call("pda_mafia_role", argumentsOf(phone)),
    readCast: (phone) => call("pda_mafia_cast", argumentsOf(phone)),
    readMission: (phone) => call("pda_mission_mine", argumentsOf(phone)),
    swapMission: (phone) => call("pda_mission_swap", argumentsOf(phone)),
    listMissions: (hostCode) => call("pda_mission_list", { p_host: hostCode }),
    approveMission: (hostCode, player) => call("pda_mission_approve", { p_host: hostCode, p_player: player }),
    releaseMission: (hostCode, player) => call("pda_mission_release", { p_host: hostCode, p_player: player }),
  };
}

function connect(): Call {
  const { supabaseUrl, supabaseKey } = config;
  return supabaseUrl && supabaseKey ? createRpc(supabaseUrl, supabaseKey) : createDemo();
}

function argumentsOf({ code, player, device }: Phone): Record<string, string> {
  return { p_code: code, p_player: player, p_device: device };
}
