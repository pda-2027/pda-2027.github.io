import { useQuery } from "@tanstack/solid-query";
import { createSignal, For, Show, type JSX } from "solid-js";
import { useApi } from "../party/api-context.ts";
import { useParty } from "../party/party.ts";
import type { GivenMission } from "../party/types.ts";
import { showToast } from "../ui/toast.ts";
import { useLive } from "./live.ts";

const REFRESH_MS = 7000;

/** Everyone's mission, for the host to approve. It stays closed until asked for, because the host is in the room too. */
export function MissionApprovals(): JSX.Element {
  const party = useParty();
  const api = useApi();
  const live = useLive();
  const [isOpen, setIsOpen] = createSignal(false);
  const given = useQuery(() => ({
    queryKey: ["missions", party.hostCode()] as const,
    queryFn: () => api.listMissions(party.hostCode()),
    enabled: isOpen(),
    refetchInterval: REFRESH_MS,
  }));

  const approve = async ({ player }: GivenMission): Promise<void> => {
    const name = party.nameOf(player);
    if (!confirm(`Aprovar a missão de ${name}? A equipa ganha um ponto.`)) return;
    const hostCode = party.hostCode();
    const team = party.players().find(({ id }) => id === player)?.team;
    const isApproved = await party.act(() => api.approveMission(hostCode, player), `Missão de ${name} aprovada!`);
    void given.refetch();
    if (!isApproved) return;
    const hasPoint = Boolean(team) && live.send({ type: "score", team: team ?? 0, delta: 1 });
    if (!hasPoint) showToast(`Missão aprovada, mas sem ponto. Junta-o à equipa de ${name} em Equipas.`);
  };
  return (
    <>
      <button type="button" class="btn btn--line" id="missionsList" onClick={() => setIsOpen(!isOpen())}>
        {isOpen() ? "Esconder missões" : "Aprovar missões"}
      </button>
      <Show when={isOpen() && given.isSuccess}>
        <Show when={(given.data ?? []).length > 0} fallback={<p>Ainda ninguém abriu a sua missão.</p>}>
          <p>Aqui vês a missão de cada pessoa: não deixes a lista à vista.</p>
          <ul class="ideas" id="givenMissions">
            <For each={given.data ?? []}>
              {(mission) => (
                <li>
                  <span>{party.nameOf(mission.player)}<small>{mission.text + (mission.swapped ? " (trocou)" : "")}</small></span>
                  <Show when={!mission.approved} fallback={<b>Aprovada</b>}>
                    <button type="button" class="btn" id={`approve-${mission.player}`} onClick={() => void approve(mission)}>Aprovar</button>
                  </Show>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </Show>
    </>
  );
}
