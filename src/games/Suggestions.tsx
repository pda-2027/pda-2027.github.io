import { createMemo, createSignal, For, Show, type JSX } from "solid-js";
import { useApi } from "../party/api-context.ts";
import { useParty } from "../party/party.ts";
import { RemoveButton } from "../ui/RemoveButton.tsx";

/** Categories for the words game. The database only sends them to the host. */
export function Suggestions(): JSX.Element {
  const party = useParty();
  const api = useApi();
  const [body, setBody] = createSignal("");
  const [isSending, setIsSending] = createSignal(false);
  const ideas = createMemo(() => (party.data()?.entries ?? []).filter(({ kind }) => kind === "palavras"));
  let field!: HTMLInputElement;
  const suggest = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();
    if (!body().trim()) return field.focus();
    const { code, player } = party.phone();
    const text = body();
    setIsSending(true);
    const isSaved = await party.act(() => api.add(code, player, "palavras", text), "Categoria guardada. Só o admin a vê.");
    setIsSending(false);
    if (isSaved) setBody("");
  };
  return (
    <>
      <form noValidate onSubmit={(event) => void suggest(event)}>
        <label for="newIdea">Sugere uma categoria</label>
        <div class="ask">
          <input id="newIdea" maxLength={140} placeholder="Marcas de carros" autocomplete="off" ref={field}
            value={body()} onInput={(event) => setBody(event.currentTarget.value)} />
          <button class="btn" type="submit" disabled={isSending()}>Juntar</button>
        </div>
      </form>
      <Show when={ideas().length > 0}>
        <ul class="ideas" id="ideas">
          <For each={ideas()}>
            {(idea) => <li><span>{idea.body}<small>{party.nameOf(idea.player)}</small></span><RemoveButton what="entry" id={idea.id} label="esta sugestão" /></li>}
          </For>
        </ul>
      </Show>
    </>
  );
}
