import { createEffect, createSignal, For, on, Show, type JSX } from "solid-js";
import { codeOf, explain } from "../party/errors.ts";
import { useParty } from "../party/party.ts";
import { burst } from "../ui/fireworks.ts";
import { showToast } from "../ui/toast.ts";
import { Marquee } from "./Marquee.tsx";

/** The first thing everyone sees. */
export function Entrance(): JSX.Element {
  const party = useParty();
  return (
    <main class="gate" id="gate">
      <div class="curtain" aria-hidden="true" />
      <Marquee />
      <h1>Quem vem à passagem de ano?</h1>
      <p class="lead">Regista-te para entrares no sorteio das equipas.</p>
      <Ticket />
      <Show when={party.players().length > 0}>
        <div id="known">
          <h2>Já te registaste? Toca no teu nome</h2>
          <div class="chips" id="knownList">
            <For each={party.players()}>
              {(player) => <button type="button" class="chip" onClick={() => enter(player.id)}>{player.name}</button>}
            </For>
          </div>
        </div>
      </Show>
    </main>
  );

  function enter(player: string): void {
    party.enterAs(player);
    window.scrollTo(0, 0);
  }
}

function Ticket(): JSX.Element {
  const party = useParty();
  const [code, setCode] = createSignal(party.phone().code);
  const [name, setName] = createSignal("");
  const [failure, setFailure] = createSignal("");
  const [isSending, setIsSending] = createSignal(false);
  const [isCodeWrong, setIsCodeWrong] = createSignal(false);
  const needsCode = (): boolean => !party.data() || isCodeWrong();
  let codeInput: HTMLInputElement | undefined;
  createEffect(on(party.problem, setFailure));

  const submit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();
    setFailure("");
    setIsSending(true);
    try {
      const { name: known } = await party.join(code().trim(), name());
      burst(60);
      showToast(`Estás na lista, ${known}!`);
      window.scrollTo(0, 0);
    } catch (error) {
      setFailure(explain(error));
      setIsCodeWrong(codeOf(error) === "codigo_invalido");
      if (isCodeWrong()) codeInput?.focus();
    } finally {
      setIsSending(false);
    }
  };

  return (
    <form class="ticket" id="join" noValidate onSubmit={(event) => void submit(event)}>
      <div class="ticket-body">
        <Show when={needsCode()}>
          <div class="field" id="codeField">
            <label for="code">Código da festa</label>
            <input id="code" autocomplete="off" autocapitalize="none" spellcheck={false} maxLength={40} ref={codeInput}
              value={code()} onInput={(event) => setCode(event.currentTarget.value)} />
          </div>
        </Show>
        <div class="field">
          <label for="name">O teu nome</label>
          <input id="name" autocomplete="given-name" maxLength={30} placeholder="Como os teus amigos te chamam"
            value={name()} onInput={(event) => setName(event.currentTarget.value)} />
        </div>
        <Show when={failure()}><p class="error" id="joinError" role="alert">{failure()}</p></Show>
      </div>
      <div class="ticket-stub"><button class="btn" type="submit" disabled={isSending()}>Entrar na festa</button></div>
    </form>
  );
}
