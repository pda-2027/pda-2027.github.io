import { createSignal, Show, untrack, type JSX } from "solid-js";
import { useApi } from "../party/api-context.ts";
import { explain } from "../party/errors.ts";
import { useParty } from "../party/party.ts";
import type { PartyInfo } from "../party/types.ts";
import { Dialog } from "../ui/Dialog.tsx";
import { showToast } from "../ui/toast.ts";

interface InfoDialogProps {
  readonly isOpen: boolean;
  onClose(): void;
}

export function InfoDialog(props: InfoDialogProps): JSX.Element {
  return <Dialog id="infoDialog" isOpen={props.isOpen} onClose={() => props.onClose()}><InfoForm onClose={() => props.onClose()} /></Dialog>;
}

function InfoForm(props: { onClose(): void }): JSX.Element {
  const party = useParty();
  const api = useApi();
  const [failure, setFailure] = createSignal("");
  // Read once: a refresh must not change the text under someone's fingers.
  const info: PartyInfo = untrack(() => party.data()?.info) ?? {};
  const save = async (event: SubmitEvent & { currentTarget: HTMLFormElement }): Promise<void> => {
    event.preventDefault();
    const fields = readFields(event.currentTarget);
    try {
      await api.saveInfo(party.hostCode(), fields);
      void party.refresh();
      showToast("Informações guardadas");
      props.onClose();
    } catch (error) {
      setFailure(explain(error));
    }
  };
  return (
    <form id="infoForm" noValidate onSubmit={(event) => void save(event)}>
      <h2>Informações da festa</h2>
      <div class="field"><label for="i-place">Nome do sítio</label><input id="i-place" name="place" maxLength={80} placeholder="Casa do Salvador" value={info.place ?? ""} /></div>
      <div class="field"><label for="i-address">Morada</label><input id="i-address" name="address" maxLength={160} value={info.address ?? ""} /></div>
      <div class="field"><label for="i-time">Hora de chegada</label><input id="i-time" name="time" maxLength={40} placeholder="20:00" value={info.time ?? ""} /></div>
      <div class="field"><label for="i-plan">Programa, uma linha por momento</label><textarea id="i-plan" name="plan" rows={5} maxLength={900} placeholder={"20:00 Chegada\n21:00 Jantar\n22:30 Jogos"} value={info.plan ?? ""} /></div>
      <div class="field"><label for="i-notes">Outras notas</label><textarea id="i-notes" name="notes" rows={3} maxLength={600} placeholder="O que levar, onde estacionar, dress code" value={info.notes ?? ""} /></div>
      <Show when={failure()}><p class="error" id="infoError" role="alert">{failure()}</p></Show>
      <div class="row"><button class="btn" type="submit">Guardar</button><button class="btn btn--line" type="button" onClick={() => props.onClose()}>Cancelar</button></div>
    </form>
  );
}

function readFields(form: HTMLFormElement): PartyInfo {
  const entries = [...new FormData(form)].map(([key, value]) => [key, String(value).trim()] as const);
  return Object.fromEntries(entries);
}
