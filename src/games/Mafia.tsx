import { useQuery } from "@tanstack/solid-query";
import { createEffect, createSignal, For, Match, on, onCleanup, Show, Switch, type JSX } from "solid-js";
import { useApi } from "../party/api-context.ts";
import { explain } from "../party/errors.ts";
import { useParty } from "../party/party.ts";
import type { Role } from "../party/types.ts";
import { showToast } from "../ui/toast.ts";
import { MafiaHost } from "./MafiaHost.tsx";
import { roleName, roleText, sortByRole } from "./mafia-rules.ts";

const ROLE_VISIBLE_MS = 10_000;
const CAST_REFRESH_MS = 7000;

export function Mafia(): JSX.Element {
  const party = useParty();
  const isNarrator = (): boolean => party.mafia().narrator !== null && party.mafia().narrator === party.me()?.id;
  const isPlaying = (): boolean => party.mafia().players.includes(party.me()?.id ?? "");
  const isWaiting = (): boolean => party.mafia().players.length > 0 || !party.isHost();
  // A new round, or another person on this phone, starts with everything hidden again.
  const round = (): string => `${party.mafia().round}:${party.me()?.id}`;
  return (
    <div id="mafiaPlay">
      <Show when={round()} keyed>
        <Switch>
          <Match when={isNarrator()}><Narrator /></Match>
          <Match when={isPlaying()}><SecretRole /></Match>
          <Match when={isWaiting()}>
            <Badge text="Papel secreto" />
            <p class="wait">
              {party.mafia().players.length > 0 ? "Esta ronda começou sem ti. Entras na próxima." : "O teu papel secreto aparece aqui quando o admin começar a ronda."}
            </p>
          </Match>
        </Switch>
      </Show>
      <Show when={party.isHost()}><MafiaHost /></Show>
    </div>
  );
}

/** The badge is the same for every role: only the plate changes, so nobody can guess it from afar. */
function Badge(props: { readonly text: string }): JSX.Element {
  return <div class="badge"><b>{props.text}</b></div>;
}

function SecretRole(): JSX.Element {
  const party = useParty();
  const api = useApi();
  const [role, setRole] = createSignal<Role>();
  const [isOpen, setIsOpen] = createSignal(false);
  const shown = (): Role | undefined => (isOpen() ? role() : undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));

  const toggle = async (): Promise<void> => {
    clearTimeout(timer);
    if (isOpen()) return void setIsOpen(false);
    try {
      if (!role()) setRole(await api.readRole(party.phone()));
      setIsOpen(true);
      timer = setTimeout(() => setIsOpen(false), ROLE_VISIBLE_MS);
    } catch (error) {
      showToast(explain(error));
    }
  };
  return (
    <div class="role">
      <Show when={shown()} fallback={<><Badge text="Papel secreto" /><p>Já tens papel. Vê-o sem ninguém espreitar: esconde-se sozinho ao fim de 10 segundos.</p></>}>
        {(open) => <><Badge text={roleName(open())} /><p>{roleText(open())}</p></>}
      </Show>
      <button type="button" class="btn" id="roleBtn" onClick={() => void toggle()}>{isOpen() ? "Esconder" : "Ver o meu papel"}</button>
      <p>{`Narrador desta ronda: ${party.nameOf(party.mafia().narrator)}`}</p>
    </div>
  );
}

function Narrator(): JSX.Element {
  const party = useParty();
  const api = useApi();
  const [isOpen, setIsOpen] = createSignal(false);
  const cast = useQuery(() => ({
    queryKey: ["cast", party.mafia().round, party.phone().player] as const,
    queryFn: () => api.readCast(party.phone()),
    enabled: isOpen(),
    refetchInterval: CAST_REFRESH_MS,
  }));
  createEffect(on(() => cast.isError && !cast.isFetching, (hasFailed) => {
    if (!hasFailed || !isOpen()) return;
    setIsOpen(false);
    showToast(explain(cast.error));
  }));
  return (
    <div class="role">
      <Badge text="Narrador" />
      <p>És tu que conduzes esta ronda. A lista diz quem é quem: não a deixes à vista.</p>
      <button type="button" class="btn" id="castBtn" onClick={() => setIsOpen(!isOpen())}>{isOpen() ? "Esconder papéis" : "Ver quem é quem"}</button>
      <Show when={isOpen() && cast.isSuccess}>
        <ul class="ideas">
          <For each={sortByRole(cast.data ?? [])}>
            {(member) => (
              <li><span>{party.nameOf(member.id)}<small>{member.seen ? "Já viu o papel" : "Ainda não viu o papel"}</small></span><b>{roleName(member.role)}</b></li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  );
}
