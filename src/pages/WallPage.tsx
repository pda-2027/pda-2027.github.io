import { createMemo, createSignal, For, type JSX } from "solid-js";
import { useApi } from "../party/api-context.ts";
import { useParty } from "../party/party.ts";
import type { Entry, WallKind } from "../party/types.ts";
import { RemoveButton } from "../ui/RemoveButton.tsx";

const KINDS: readonly { readonly id: WallKind; readonly name: string; readonly hint: string }[] = [
  { id: "resolucao", name: "Resolução", hint: "Em 2027 vou…" },
  { id: "mensagem", name: "Mensagem", hint: "Uma mensagem para o grupo" },
];

export function WallPage(): JSX.Element {
  const party = useParty();
  const posts = createMemo(() => (party.data()?.entries ?? []).filter(({ kind }) => kind !== "palavras"));
  return (
    <>
      <h1>Mural de 2027</h1>
      <p class="lead">Uma resolução para o ano novo ou uma mensagem para o grupo.</p>
      <Compose />
      <div class="wall" id="wall">
        <For each={posts()} fallback={<p class="empty">Ainda ninguém escreveu. Estreia tu o mural.</p>}>{(entry) => <Note entry={entry} />}</For>
      </div>
    </>
  );
}

function Note(props: { readonly entry: Entry }): JSX.Element {
  const party = useParty();
  const signature = (): string => party.nameOf(props.entry.player) + (props.entry.kind === "resolucao" ? ", resolução" : "");
  return (
    <article class={`note note--${props.entry.kind}`}>
      <p>{props.entry.body}</p>
      <footer>{signature()}<RemoveButton what="entry" id={props.entry.id} label="esta entrada" /></footer>
    </article>
  );
}

function Compose(): JSX.Element {
  const party = useParty();
  const api = useApi();
  const [kind, setKind] = createSignal<WallKind>("resolucao");
  const [body, setBody] = createSignal("");
  const [isSending, setIsSending] = createSignal(false);
  let field!: HTMLTextAreaElement;
  const publish = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();
    if (!body().trim()) return field.focus();
    const { code, player } = party.phone();
    const [chosenKind, text] = [kind(), body()];
    setIsSending(true);
    const isPublished = await party.act(() => api.add(code, player, chosenKind, text), "Publicado no mural");
    setIsSending(false);
    if (isPublished) setBody("");
  };
  return (
    <form class="compose bulbs" id="post" noValidate onSubmit={(event) => void publish(event)}>
      <div class="switch">
        <For each={KINDS}>
          {({ id, name }) => <label><input type="radio" name="kind" value={id} checked={kind() === id} onChange={() => setKind(id)} /><span>{name}</span></label>}
        </For>
      </div>
      <label class="sr" for="postBody">Texto</label>
      <textarea id="postBody" rows={3} maxLength={280} placeholder={KINDS.find(({ id }) => id === kind())?.hint}
        ref={field} value={body()} onInput={(event) => setBody(event.currentTarget.value)} />
      <button class="btn" type="submit" disabled={isSending()}>Publicar no mural</button>
    </form>
  );
}
