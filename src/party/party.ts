import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/solid-query";
import { createContext, createMemo, useContext, type Accessor } from "solid-js";
import { createSaved } from "../storage.ts";
import { TV_ADDRESS } from "../ui/navigation.ts";
import { showToast } from "../ui/toast.ts";
import type { PartyApi, Phone } from "./api.ts";
import { codeOf, explain } from "./errors.ts";
import type { MafiaRound, PartyData, Player } from "./types.ts";

const REFRESH_MS = 7000;
const RETRY_MS = 3000;
const NO_ROUND: MafiaRound = { round: 0, narrator: null, players: [] };

export interface Party {
  readonly data: Accessor<PartyData | undefined>;
  readonly players: Accessor<readonly Player[]>;
  readonly mafia: Accessor<MafiaRound>;
  readonly me: Accessor<Player | undefined>;
  readonly isHost: Accessor<boolean>;
  /** Empty for anyone who is not the host. */
  readonly hostCode: Accessor<string>;
  readonly phone: Accessor<Phone>;
  /** Why the party could not be loaded, in words, or nothing. */
  readonly problem: Accessor<string>;
  readonly isOpening: Accessor<boolean>;
  nameOf(player: string | null): string;
  join(code: string, name: string): Promise<Player>;
  enterAs(player: string): void;
  leave(): void;
  becomeHost(hostCode: string): Promise<void>;
  stopHosting(): void;
  /** Runs a change, then brings the page up to date. Says what went wrong, and answers whether it worked. */
  act(change: () => Promise<unknown>, done?: string): Promise<boolean>;
  refresh(): Promise<void>;
}

export function createParty(api: PartyApi): Party {
  const [code, setCode] = createSaved("code", takeInvite());
  const [savedHostCode, setHostCode] = createSaved("host");
  const [player, setPlayer] = createSaved("me");
  const [device, setDevice] = createSaved("device");
  if (!device()) setDevice(newDevice());

  const client = useQueryClient();
  const query = useQuery(() => ({
    queryKey: ["party", code(), savedHostCode()] as const,
    queryFn: ({ queryKey: [, partyCode, hostCode] }) => api.read(partyCode, hostCode),
    enabled: code() !== "",
    placeholderData: keepPreviousData,
    reconcile: "id",
    refetchInterval: ({ state }) => {
      if (codeOf(state.error) === "codigo_invalido") return false;
      return state.data ? REFRESH_MS : RETRY_MS;
    },
  }));

  // A failed refresh keeps the last good party on screen, instead of sending everyone back to the entrance.
  const data = createMemo<PartyData | undefined>((last) => (query.isSuccess ? query.data : last));
  // The sentence stays while the app tries again, so it does not blink.
  const problem = createMemo<string>((last) => {
    if (query.isError && !data()) return explain(query.error);
    return query.isSuccess ? "" : last;
  }, "");
  const isFirstTry = (): boolean => query.isPending && query.errorUpdateCount === 0;
  const players = createMemo(() => data()?.players ?? []);
  const isHost = createMemo(() => savedHostCode() !== "" && data()?.host === true);
  const refresh = (): Promise<void> => client.invalidateQueries({ queryKey: ["party"] });
  const leave = (): void => setPlayer("");

  const act = async (change: () => Promise<unknown>, done = ""): Promise<boolean> => {
    try {
      await change();
    } catch (error) {
      showToast(explain(error));
      if (codeOf(error) === "pessoa_desconhecida") leave();
      return false;
    }
    // It is saved. If the page cannot refresh right now, the next refresh shows it.
    void refresh();
    if (done) showToast(done);
    return true;
  };

  return {
    data,
    players,
    mafia: () => data()?.mafia ?? NO_ROUND,
    me: createMemo(() => players().find(({ id }) => id === player())),
    isHost,
    hostCode: () => (isHost() ? savedHostCode() : ""),
    phone: () => ({ code: code(), player: player(), device: device() }),
    problem,
    isOpening: () => code() !== "" && !data() && isFirstTry(),
    nameOf: (id) => players().find((one) => one.id === id)?.name ?? "Alguém",
    join: async (typedCode, name) => {
      const joined = await api.join(typedCode, name);
      setCode(typedCode);
      setPlayer(joined.id);
      await refresh();
      return joined;
    },
    enterAs: setPlayer,
    leave,
    becomeHost: async (typed) => {
      const party = await api.read(code(), typed);
      if (!party.host) throw new Error("anfitriao_invalido");
      client.setQueryData(["party", code(), typed], party);
      setHostCode(typed);
    },
    stopHosting: () => setHostCode(""),
    act,
    refresh,
  };
}

/** The invite link carries the code (…/#c=CODE, or …/#tv&c=CODE). It leaves the address bar, but this phone remembers it. */
function takeInvite(): string {
  const invite = /[#&]c=([^&]+)/.exec(location.hash)?.[1];
  if (!invite) return "";
  const [place = ""] = location.hash.split("&");
  history.replaceState(null, "", location.pathname + location.search + (place === TV_ADDRESS ? place : ""));
  try {
    return decodeURIComponent(invite);
  } catch {
    return "";
  }
}

function newDevice(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export const PartyContext = createContext<Party>();

export function useParty(): Party {
  const party = useContext(PartyContext);
  if (!party) throw new Error("useParty needs a PartyContext");
  return party;
}
