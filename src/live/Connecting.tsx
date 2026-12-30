import { Show, type JSX } from "solid-js";
import { useLive } from "./live.ts";

export function Connecting(): JSX.Element {
  const live = useLive();
  return <Show when={live.isAvailable}><p class="wait">A ligar aos jogos ao vivo…</p></Show>;
}
