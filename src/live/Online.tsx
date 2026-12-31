import { Show, type JSX } from "solid-js";
import { useParty } from "../party/party.ts";
import { listNames } from "../party/teams.ts";

interface OnlineProps {
  readonly names: readonly string[];
}

/** Who would get a game if it started right now. */
export function Online(props: OnlineProps): JSX.Element {
  const party = useParty();
  const missing = (): readonly string[] => party.players().map(({ name }) => name).filter((name) => !props.names.includes(name));
  return (
    <div class="online" role="status">
      <p><b>{`Ligados agora (${props.names.length}):`}</b>{` ${listNames(props.names)}`}</p>
      <Show when={missing().length > 0}><p><b>Por ligar:</b>{` ${listNames(missing())}`}</p></Show>
    </div>
  );
}
