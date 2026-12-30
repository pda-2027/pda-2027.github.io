import { Show, type JSX } from "solid-js";
import { useParty } from "../party/party.ts";

interface OnlineProps {
  readonly names: readonly string[];
}

/** Who would get a game if it started right now. */
export function Online(props: OnlineProps): JSX.Element {
  const party = useParty();
  const missing = (): readonly string[] => party.players().map(({ name }) => name).filter((name) => !props.names.includes(name));
  return (
    <div class="online" role="status">
      <p><b>{`Ligados agora (${props.names.length}):`}</b>{` ${props.names.join(", ")}`}</p>
      <Show when={missing().length > 0}><p><b>Por ligar:</b>{` ${missing().join(", ")}. Têm de abrir o site no telemóvel.`}</p></Show>
    </div>
  );
}
