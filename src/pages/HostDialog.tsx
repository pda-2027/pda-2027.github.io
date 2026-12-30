import { createSignal, Show, type JSX } from "solid-js";
import { explain } from "../party/errors.ts";
import { useParty } from "../party/party.ts";
import { Dialog } from "../ui/Dialog.tsx";

interface HostDialogProps {
  readonly isOpen: boolean;
  onClose(): void;
}

export function HostDialog(props: HostDialogProps): JSX.Element {
  return <Dialog id="hostDialog" isOpen={props.isOpen} onClose={() => props.onClose()}><HostForm onClose={() => props.onClose()} /></Dialog>;
}

function HostForm(props: { onClose(): void }): JSX.Element {
  const party = useParty();
  const [code, setCode] = createSignal("");
  const [failure, setFailure] = createSignal("");
  const submit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();
    setFailure("");
    try {
      await party.becomeHost(code().trim());
      props.onClose();
    } catch (error) {
      setFailure(explain(error));
    }
  };
  return (
    <form id="hostForm" noValidate onSubmit={(event) => void submit(event)}>
      <h2>Entrar como admin</h2>
      <p>Podes sortear equipas, editar as informações e apagar entradas.</p>
      <div class="field"><label for="hostCode">Código de admin</label><input id="hostCode" type="password" autocomplete="off" onInput={(event) => setCode(event.currentTarget.value)} /></div>
      <Show when={failure()}><p class="error" id="hostError" role="alert">{failure()}</p></Show>
      <div class="row"><button class="btn" type="submit">Entrar</button><button class="btn btn--line" type="button" onClick={() => props.onClose()}>Cancelar</button></div>
    </form>
  );
}
