import { createEffect, Show, type JSX, type ParentProps } from "solid-js";

interface DialogProps {
  readonly id: string;
  readonly isOpen: boolean;
  onClose(): void;
}

/** The browser's own dialog. Its content is made anew each time, so it never opens with old text. */
export function Dialog(props: ParentProps<DialogProps>): JSX.Element {
  let dialog!: HTMLDialogElement;
  createEffect(() => {
    if (props.isOpen && !dialog.open) dialog.showModal();
    if (!props.isOpen && dialog.open) dialog.close();
  });
  return (
    <dialog id={props.id} ref={dialog} onClose={() => props.onClose()}>
      <Show when={props.isOpen}>{props.children}</Show>
    </dialog>
  );
}
