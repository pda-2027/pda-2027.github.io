import { Show, type JSX } from "solid-js";
import { useParty } from "../party/party.ts";
import { useApi } from "../party/api-context.ts";

interface RemoveButtonProps {
  readonly what: "player" | "entry";
  readonly id: string;
  readonly label: string;
}

export function RemoveButton(props: RemoveButtonProps): JSX.Element {
  const party = useParty();
  const api = useApi();
  const remove = (): void => {
    if (!confirm(`Apagar ${props.label}?`)) return;
    const [hostCode, what, id] = [party.hostCode(), props.what, props.id];
    void party.act(() => api.remove(hostCode, what, id));
  };
  return (
    <Show when={party.isHost()}>
      <button type="button" class="x" aria-label={`Apagar ${props.label}`} onClick={remove}>×</button>
    </Show>
  );
}
