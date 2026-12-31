import { createMemo, Show, type JSX } from "solid-js";
import { joinNames } from "../party/teams.ts";
import { giveAwards, type Award } from "./awards.ts";
import type { SidesResult } from "./protocol.ts";

/** How a game of De Que Lado Estás? is remembered: who paid, who followed the crowd and who thinks alike. */
export function Ending(props: { readonly past: readonly SidesResult[] }): JSX.Element {
  const awards = createMemo(() => giveAwards(props.past));
  const total = (): number => props.past.length;
  return (
    <div class="role" id="ending">
      <p class="question">Fim do jogo!</p>
      <div class="awards">
        <Prize title="Almas gémeas" award={awards().twins} text={(times) => `Votaram igual em ${times} de ${total()}`} />
        <Prize title="Quem mais pagou" award={awards().payers} text={(times) => (times === 1 ? "Pagou 1 vez" : `Pagou ${times} vezes`)} />
        <Prize title="Sempre com a maioria" award={awards().majority} text={(times) => `Do lado certo em ${times} de ${total()}`} />
      </div>
    </div>
  );
}

interface PrizeProps {
  readonly title: string;
  readonly award: Award | null;
  readonly text: (times: number) => string;
}

function Prize(props: PrizeProps): JSX.Element {
  return (
    <Show when={props.award}>
      {(award) => <div class="award"><small>{props.title}</small><b>{joinNames(award().names)}</b><p>{props.text(award().times)}</p></div>}
    </Show>
  );
}
