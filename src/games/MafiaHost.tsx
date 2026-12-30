import { createMemo, createSignal, For, Show, type JSX } from "solid-js";
import { useLive } from "../live/live.ts";
import type { StageGame } from "../live/protocol.ts";
import { useApi } from "../party/api-context.ts";
import { explain } from "../party/errors.ts";
import { useParty } from "../party/party.ts";
import { showToast } from "../ui/toast.ts";
import { hasEnoughPeople, MAFIA_COUNTS, suggestMafia } from "./mafia-rules.ts";

/** The host starts and ends rounds, but also plays: they never see the roles. */
export function MafiaHost(): JSX.Element {
  const party = useParty();
  const api = useApi();
  const live = useLive();
  const [skipped, setSkipped] = createSignal<ReadonlySet<string>>(new Set());
  const [chosen, setChosen] = createSignal(0);
  const [isDealing, setIsDealing] = createSignal(false);
  const playing = createMemo(() => party.players().filter(({ id }) => !skipped().has(id)));
  const automatic = (): number => suggestMafia(playing().length);
  const isRunning = (): boolean => party.mafia().players.length > 0;

  const toggle = (player: string): void => {
    const next = new Set(skipped());
    if (!next.delete(player)) next.add(player);
    setSkipped(next);
  };
  /** Without the live server, players are still called through the database. */
  const showEveryone = (game: StageGame | null): void => {
    if (live.state()) live.send({ type: "stage", game });
  };
  const deal = async (): Promise<void> => {
    const count = chosen() || automatic();
    if (!hasEnoughPeople(playing().length, count)) {
      return showToast(explain(new Error("poucos_jogadores")));
    }
    if (isRunning() && !confirm("Começar nova ronda? Os papéis atuais desaparecem.")) return;
    setIsDealing(true);
    const hostCode = party.hostCode();
    const players = playing().map(({ id }) => id);
    const isDealt = await party.act(() => api.dealRoles(hostCode, players, count));
    if (isDealt) showEveryone("mafia");
    setIsDealing(false);
  };
  const end = async (): Promise<void> => {
    if (!confirm("Terminar a ronda? Os papéis desaparecem dos telemóveis.")) return;
    const hostCode = party.hostCode();
    const isEnded = await party.act(() => api.endRound(hostCode), "Ronda terminada");
    if (isEnded) showEveryone(null);
  };
  return (
    <div class="narrator">
      <h3>{isRunning() ? "Ronda a decorrer" : "Começar uma ronda"}</h3>
      <Show when={isRunning()}><button type="button" class="btn btn--line" id="endBtn" onClick={() => void end()}>Terminar ronda</button></Show>
      <p>{`Toca em quem fica de fora. ${describeEntries(playing().length)} no sorteio, e uma delas sai como narrador.`}</p>
      <div class="chips">
        <For each={party.players()}>
          {(player) => (
            <button type="button" class="chip pick" id={`mp-${player.id}`} aria-pressed={!skipped().has(player.id)} onClick={() => toggle(player.id)}>
              {player.name + (player.id === party.me()?.id ? " (tu)" : "")}
            </button>
          )}
        </For>
      </div>
      <div class="deal">
        <label for="mafiaCount">Mafiosos</label>
        <select id="mafiaCount" onChange={(event) => setChosen(Number(event.currentTarget.value))}>
          <option value={0}>{`Automático: ${automatic()}`}</option>
          <For each={MAFIA_COUNTS}>{(count) => <option value={count}>{count}</option>}</For>
        </select>
        <button type="button" class="btn" classList={{ "btn--line": isRunning() }} id="dealBtn" disabled={isDealing()} onClick={() => void deal()}>
          {isRunning() ? "Nova ronda" : "Distribuir papéis"}
        </button>
      </div>
    </div>
  );
}

function describeEntries(people: number): string {
  return people === 1 ? "Entra 1 pessoa" : `Entram ${people} pessoas`;
}
