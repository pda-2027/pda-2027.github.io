import { createSignal, onCleanup, Show, type JSX } from "solid-js";
import { useLive } from "./live.ts";

const PATIENCE_MS = 8000;

/** Some networks block the live server, and waiting longer never helps there. */
export function Connecting(): JSX.Element {
  const live = useLive();
  const [isStuck, setIsStuck] = createSignal(false);
  const timer = setTimeout(() => setIsStuck(true), PATIENCE_MS);
  onCleanup(() => clearTimeout(timer));
  return (
    <Show when={live.isAvailable}>
      <Show when={isStuck()} fallback={<p class="wait">A ligar aos jogos ao vivo…</p>}>
        <p class="wait" role="status">Não estamos a conseguir ligar. Esta rede pode estar a bloquear os jogos: desliga o Wi-Fi e usa os dados móveis, ou experimenta noutro telemóvel.</p>
      </Show>
    </Show>
  );
}
